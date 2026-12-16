// Pure logic for the door verifier (S26-S28, S31, D5, D6, D9).
// No React, no browser APIs: everything here is deterministic and testable.
import type {
  EventoPuerta,
  IngresoResultado,
  InscripcionEstado,
  InscripcionTipo,
  InvitadoPuerta,
} from '@/lib/eventosApi'

/** Guest list stored on the device (IndexedDB), one per event. */
export interface ListaLocal {
  eventoId: string
  evento: EventoPuerta
  /** Server cursor for the next incremental sync (`desde`). */
  servidor_at: string
  /** Device time of the last successful sync (shown as "actualizada HH:MM"). */
  sincronizada_at: string
  invitados: InvitadoPuerta[]
}

/** Entry recorded on the device that still has to be uploaded. */
export interface IngresoPendiente {
  dni: string
  escaneado_at: string
}

export interface ColaLocal {
  eventoId: string
  items: IngresoPendiente[]
}

export type MotivoRechazo = 'no pagó' | 'no confirmó asistencia' | 'entrada anulada'

export type Verdict =
  | { kind: 'qr_invalido' }
  | { kind: 'no_esta'; dni: string }
  | { kind: 'no_autorizado'; dni: string; invitado: InvitadoPuerta; motivo: MotivoRechazo }
  | {
      kind: 'autorizado'
      dni: string
      invitado: InvitadoPuerta
      /** Earlier entry time when the person already got in (S31, D9). */
      ingresoPrevio: string | null
      /** Entry time recorded by this scan (null when it was a repeat). */
      ingresoAhora: string | null
    }

export type QrParse = { ok: true; dni: string } | { ok: false }

/** Accepts "38.123.456", "38 123 456" or "38123456". Returns digits only, or null. */
export function normalizeDni(raw: string): string | null {
  const clean = raw.trim().replace(/[.\s]/g, '')
  return /^\d{6,10}$/.test(clean) ? clean : null
}

/** QR format is `<DNI>-<eventoId>` (S9). The event id is a UUID, so split on the first dash. */
export function parseQr(raw: string, eventoId: string): QrParse {
  const value = raw.trim()
  const dash = value.indexOf('-')
  if (dash <= 0) return { ok: false }
  const dni = normalizeDni(value.slice(0, dash))
  const qrEvento = value.slice(dash + 1).trim().toLowerCase()
  if (!dni || !qrEvento || qrEvento !== eventoId.trim().toLowerCase()) return { ok: false }
  return { ok: true, dni }
}

export function findInvitado(invitados: InvitadoPuerta[], dni: string): InvitadoPuerta | undefined {
  return invitados.find((inv) => inv.dni === dni)
}

export function denialReason(estado: InscripcionEstado): MotivoRechazo | null {
  switch (estado) {
    case 'habilitado':
      return null
    case 'pendiente_pago':
    case 'pago_informado':
      return 'no pagó'
    case 'pendiente_confirmacion':
      return 'no confirmó asistencia'
    case 'rechazado':
      return 'entrada anulada'
    default:
      return 'entrada anulada'
  }
}

/** Local decision for a DNI. Does not record the entry (see registerIngreso). */
export function evaluate(invitado: InvitadoPuerta | undefined, dni: string): Verdict {
  if (!invitado) return { kind: 'no_esta', dni }
  const motivo = denialReason(invitado.estado)
  if (motivo) return { kind: 'no_autorizado', dni, invitado, motivo }
  return { kind: 'autorizado', dni, invitado, ingresoPrevio: invitado.ingresado_at, ingresoAhora: null }
}

function time(iso: string | null | undefined): number {
  if (!iso) return Number.NaN
  return new Date(iso).getTime()
}

/** Earliest of two ISO timestamps; nulls/invalid values are ignored. */
export function earliestIso(a: string | null | undefined, b: string | null | undefined): string | null {
  const ta = time(a)
  const tb = time(b)
  if (Number.isNaN(ta)) return Number.isNaN(tb) ? null : (b as string)
  if (Number.isNaN(tb)) return a as string
  return ta <= tb ? (a as string) : (b as string)
}

/**
 * Merges a server response into the local list (by id, falling back to dni).
 * - `completa`: the server sent the whole list, so guests missing from it are dropped.
 * - The earliest known `ingresado_at` (device or server) always wins (D9).
 */
export function mergeInvitados(
  local: InvitadoPuerta[],
  incoming: InvitadoPuerta[],
  completa: boolean,
  ids?: string[] | null,
): InvitadoPuerta[] {
  const byId = new Map(local.map((inv) => [inv.id, inv]))
  const byDni = new Map(local.map((inv) => [inv.dni, inv]))
  const merged = new Map<string, InvitadoPuerta>(completa ? [] : local.map((inv) => [inv.id, inv]))

  for (const server of incoming) {
    const previous = byId.get(server.id) ?? byDni.get(server.dni)
    if (previous && previous.id !== server.id) merged.delete(previous.id)
    merged.set(server.id, {
      ...server,
      ingresado_at: earliestIso(previous?.ingresado_at, server.ingresado_at),
    })
  }
  // People the club deleted never come back as changed rows: an incremental
  // answer lists every current id, so anything else is dropped.
  if (!completa && ids) {
    const vigentes = new Set(ids)
    for (const id of merged.keys()) if (!vigentes.has(id)) merged.delete(id)
  }
  return Array.from(merged.values())
}

/** Records the first entry on the device. Keeps an existing (earlier) time. */
export function registerIngreso(invitados: InvitadoPuerta[], dni: string, at: string): InvitadoPuerta[] {
  return invitados.map((inv) =>
    inv.dni === dni ? { ...inv, ingresado_at: earliestIso(inv.ingresado_at, at) } : inv,
  )
}

/** Applies the server answer for uploaded entries: earliest time wins, state follows the server. */
export function applyIngresoResultados(
  invitados: InvitadoPuerta[],
  resultados: IngresoResultado[],
): InvitadoPuerta[] {
  const byDni = new Map(resultados.filter((r) => r.encontrado).map((r) => [r.dni, r]))
  if (byDni.size === 0) return invitados
  return invitados.map((inv) => {
    const res = byDni.get(inv.dni)
    if (!res) return inv
    return {
      ...inv,
      estado: res.estado ?? inv.estado,
      autorizado: res.autorizado,
      ingresado_at: earliestIso(inv.ingresado_at, res.ingresado_at),
    }
  })
}

/** Adds an entry to the upload queue; one entry per DNI, keeping the earliest scan. */
export function enqueue(queue: IngresoPendiente[], item: IngresoPendiente): IngresoPendiente[] {
  const existing = queue.find((q) => q.dni === item.dni)
  if (!existing) return [...queue, item]
  const escaneado_at = earliestIso(existing.escaneado_at, item.escaneado_at) ?? item.escaneado_at
  return queue.map((q) => (q.dni === item.dni ? { ...q, escaneado_at } : q))
}

/** Removes the uploaded entries, keeping anything queued while the request was in flight. */
export function removeSent(queue: IngresoPendiente[], sent: IngresoPendiente[]): IngresoPendiente[] {
  const keys = new Set(sent.map((s) => `${s.dni}|${s.escaneado_at}`))
  return queue.filter((q) => !keys.has(`${q.dni}|${q.escaneado_at}`))
}

/** True when the server reports an entry earlier than the one this device just recorded. */
export function earlierServerIngreso(
  verdict: Verdict,
  resultados: IngresoResultado[],
): string | null {
  if (verdict.kind !== 'autorizado' || !verdict.ingresoAhora) return null
  const res = resultados.find((r) => r.dni === verdict.dni && r.encontrado)
  if (!res?.ingresado_at) return null
  return time(res.ingresado_at) < time(verdict.ingresoAhora) ? res.ingresado_at : null
}

/** "21:43" in the device's local time. */
export function formatHora(iso: string | null | undefined): string {
  const t = time(iso)
  if (Number.isNaN(t)) return '--:--'
  const d = new Date(t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function tipoLabel(tipo: InscripcionTipo): string {
  switch (tipo) {
    case 'jugador':
      return 'Jugador'
    case 'acompanante':
      return 'Acompañante'
    default:
      return 'Invitado'
  }
}
