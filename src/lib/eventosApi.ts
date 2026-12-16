// Client for the club events feature (feature/fiesta).
// Backend contract: seguro-deportivo-backend/src/modules/eventos (responses are { success, data }).
import { apiFetch } from './api'

const API_URL = process.env.NEXT_PUBLIC_API_URL

export type EventoAudiencia = 'jugadores' | 'todos'
export type InscripcionTipo = 'jugador' | 'general' | 'acompanante'
export type InscripcionEstado =
  | 'pendiente_confirmacion'
  | 'pendiente_pago'
  | 'pago_informado'
  | 'habilitado'
  | 'rechazado'

export interface EventoResumen {
  total: number
  jugadores: number
  acompanantes: number
  generales: number
  habilitados: number
  pendientes_pago: number
  pagos_informados: number
  rechazados: number
  ingresados: number
}

export interface Evento {
  id: string
  club_id: string
  titulo: string
  descripcion: string | null
  fecha: string // YYYY-MM-DD
  hora: string | null // HH:MM[:SS]
  ubicacion: string | null
  imagen_url: string | null
  fondo_url: string | null
  audiencia: EventoAudiencia
  precio_jugador: number
  precio_acompanante: number
  precio_general: number
  pago_banco: string | null
  pago_cbu: string | null
  pago_alias: string | null
  pago_titular: string | null
  activo: boolean
  finalizado_at: string | null
  created_at: string
  updated_at: string
  resumen: EventoResumen
  /** Max tickets (1-20000); null = no limit (S40). */
  cupo_maximo: number | null
  /** Non-rejected tickets, including the ones the club added (D10). */
  cupo_ocupado: number
  inscripciones_pausadas: boolean
}

/** Allowed range for `cupo_maximo` (S40). */
export const CUPO_MIN = 1
export const CUPO_MAX = 20000

export interface InscripcionStaff {
  id: string
  evento_id: string
  jugador_id: string | null
  dni: string
  nombre: string
  tipo: InscripcionTipo
  estado: InscripcionEstado
  monto: number
  pago_titular: string | null
  pago_monto: number | null
  pago_informado_at: string | null
  confirmado_at: string | null
  ingresado_at: string | null
  invitado_por: string | null
  invitado_por_nombre: string | null
  acompanante_id: string | null
  acompanante_nombre: string | null
  qr: string | null
  created_at: string
  updated_at: string
}

export type InscripcionesFiltro =
  | 'todos'
  | 'jugadores'
  | 'generales'
  | 'acompanantes'
  | 'pagados'
  | 'no_pagados'
  | 'por_revisar'
  | 'habilitados'
  | 'rechazados'

export interface EventoFormData {
  titulo?: string
  descripcion?: string
  fecha?: string
  hora?: string
  ubicacion?: string
  audiencia?: EventoAudiencia
  precio_jugador?: number
  precio_acompanante?: number
  precio_general?: number
  pago_banco?: string
  pago_cbu?: string
  pago_alias?: string
  pago_titular?: string
  /** null clears the limit (sent as JSON, see updateEvento). */
  cupo_maximo?: number | null
  imagen?: File | null
  fondo?: File | null
}

export interface MiEntrada {
  id: string
  dni: string
  nombre: string
  tipo: InscripcionTipo
  estado: InscripcionEstado
  monto: number
  pago_titular: string | null
  pago_monto: number | null
  pago_informado_at: string | null
  ingresado_at: string | null
  /** `${dni}-${evento_id}`; only present when estado === 'habilitado'. */
  qr: string | null
}

export interface DatosPago {
  banco: string | null
  cbu: string | null
  alias: string | null
  titular: string | null
}

export interface EventoJugador {
  id: string
  club_id: string
  titulo: string
  descripcion: string | null
  fecha: string
  hora: string | null
  ubicacion: string | null
  imagen_url: string | null
  fondo_url: string | null
  audiencia: EventoAudiencia
  cupo_maximo: number | null
  cupo_ocupado: number
  inscripciones_pausadas: boolean
  cupo_lleno: boolean
  soy_jugador: boolean
  precio: number
  precio_acompanante: number
  puede_inscribirse: boolean
  puede_agregar_acompanante: boolean
  mi_inscripcion: MiEntrada | null
  acompanante: MiEntrada | null
  invitado_por_nombre: string | null
  datos_pago: DatosPago | null
}

export type BuscarAcompananteResult =
  | { encontrado: true; nombre: string; apellido_inicial: string }
  | { encontrado: false }

export interface EventoPuerta {
  id: string
  titulo: string
  fecha: string
  hora: string | null
  ubicacion: string | null
  imagen_url?: string | null
}

export interface InvitadoPuerta {
  id: string
  dni: string
  nombre: string
  tipo: InscripcionTipo
  estado: InscripcionEstado
  autorizado: boolean
  ingresado_at: string | null
  updated_at: string
  invitado_por_nombre: string | null
}

export interface ListaPuerta {
  evento: EventoPuerta
  /** Server time to send back as `desde` on the next incremental sync. */
  servidor_at: string
  /** true when `desde` was not sent (full list). */
  completa: boolean
  /** Incremental sync only: every current row id, to drop deleted people. */
  ids?: string[] | null
  inscripciones: InvitadoPuerta[]
}

export interface IngresoResultado {
  dni: string
  encontrado: boolean
  autorizado: boolean
  nombre: string | null
  tipo: InscripcionTipo | null
  estado: InscripcionEstado | null
  ingresado_at: string | null
  ya_ingresado: boolean
}

async function data<T>(path: string, options: RequestInit = {}): Promise<T> {
  const json = await apiFetch(path, options)
  return json?.data as T
}

const post = (body?: unknown): RequestInit => ({
  method: 'POST',
  body: body === undefined ? undefined : JSON.stringify(body),
})

// Multipart (create/update with images). apiFetch forces JSON content type, so
// this sends FormData directly and lets the browser set the boundary.
async function multipart<T>(path: string, method: 'POST' | 'PATCH', form: EventoFormData): Promise<T> {
  const fd = new FormData()
  for (const [key, value] of Object.entries(form)) {
    if (value === undefined || value === null) continue
    if (value instanceof File) fd.append(key, value)
    else fd.append(key, String(value))
  }
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
  const res = await fetch(`${API_URL}${path}`, {
    method,
    body: fd,
    headers: {
      'ngrok-skip-browser-warning': 'true',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  const text = await res.text()
  const json = text ? JSON.parse(text) : null
  if (!res.ok) {
    throw new Error(json?.error?.message || json?.message || 'No se pudo guardar el evento')
  }
  return json?.data as T
}

// ── Club (dueño y administradora) ───────────────────────────────────────
export const getEventosClub = () => data<Evento[]>('/eventos/club')
export const getEventosPendientes = () =>
  data<{ total: number; por_evento: Record<string, number> }>('/eventos/club/pendientes')
export const getEventoClub = (id: string) => data<Evento>(`/eventos/club/${id}`)
export const createEvento = (form: EventoFormData) => multipart<Evento>('/eventos/club', 'POST', form)
/**
 * Multipart cannot carry null, so clearing the limit goes as a JSON PATCH.
 * Returns the latest event, or null when nothing was sent.
 */
export async function updateEvento(id: string, form: EventoFormData): Promise<Evento | null> {
  const { cupo_maximo, ...rest } = form
  let result: Evento | null = null
  const multipartForm: EventoFormData = cupo_maximo === null ? rest : form
  if (Object.keys(multipartForm).length > 0) result = await multipart<Evento>(`/eventos/club/${id}`, 'PATCH', multipartForm)
  if (cupo_maximo === null) {
    result = await data<Evento>(`/eventos/club/${id}`, { method: 'PATCH', body: JSON.stringify({ cupo_maximo: null }) })
  }
  return result
}
export const finalizarEvento = (id: string) => data<Evento>(`/eventos/club/${id}/finalizar`, post())
/** Stop/resume player sign-ups and companions (S44). The club can still add people. */
export const pausarInscripciones = (id: string) => data<Evento>(`/eventos/club/${id}/pausar`, post())
export const reabrirInscripciones = (id: string) => data<Evento>(`/eventos/club/${id}/reabrir`, post())
export const eliminarEvento = (id: string) => data<{ id: string }>(`/eventos/club/${id}`, { method: 'DELETE' })
export const getInscripcionesEvento = (id: string, filtro: InscripcionesFiltro = 'todos', search?: string) => {
  const q = new URLSearchParams({ filtro })
  if (search) q.set('search', search)
  return data<InscripcionStaff[]>(`/eventos/club/${id}/inscripciones?${q}`)
}
/** How the club got paid when nobody reported a transfer (S35). */
export type MedioPago = 'efectivo' | 'transferencia'
export const confirmarInscripcion = (eventoId: string, inscId: string, medio?: MedioPago) =>
  data<InscripcionStaff>(
    `/eventos/club/${eventoId}/inscripciones/${inscId}/confirmar`,
    post(medio ? { medio } : undefined)
  )
export const rechazarInscripcion = (eventoId: string, inscId: string) =>
  data<InscripcionStaff>(`/eventos/club/${eventoId}/inscripciones/${inscId}/rechazar`, post())
/** Undo a payment confirmed by mistake: back to pendiente_pago, without QR. */
export const marcarNoPagado = (eventoId: string, inscId: string) =>
  data<InscripcionStaff>(`/eventos/club/${eventoId}/inscripciones/${inscId}/no-pagado`, post())
/** Remove someone who has not entered and has no recorded payment. */
export const eliminarInscripcion = (eventoId: string, inscId: string) =>
  data<{ id: string }>(`/eventos/club/${eventoId}/inscripciones/${inscId}`, { method: 'DELETE' })
export type BuscarPersonaResult =
  | {
      registrado: true
      jugador_id: string
      dni: string
      nombre: string
      apellido: string
      /** Jugador of this club by the S7 rule (team, delegate or paid insurance). */
      es_jugador: boolean
      ya_inscripto: boolean
    }
  | { registrado: false; dni: string; es_jugador: false; ya_inscripto: boolean }
/** Looks up a DNI before the club adds someone (S43). */
export const buscarPersona = (eventoId: string, dni: string) =>
  data<BuscarPersonaResult>(`/eventos/club/${eventoId}/personas?dni=${encodeURIComponent(dni)}`)
/**
 * Club adds a person (S41-S43): ticket is habilitado (paid, with QR) at the event price,
 * ignoring cupo and pause. `nombre` is only needed when the DNI is not registered.
 * A jugador of the club (detected by the backend, S7) at price 0 needs no `medio` (S46).
 */
export const agregarInvitado = (
  eventoId: string,
  body: { dni: string; nombre?: string; medio?: MedioPago; paga_despues?: boolean; invitado_por?: string }
) => data<InscripcionStaff>(`/eventos/club/${eventoId}/invitados`, post(body))

// ── Jugador ─────────────────────────────────────────────────────────────
export const getEventosJugador = () => data<EventoJugador[]>('/eventos/jugador')
export const getEventoJugador = (id: string) => data<EventoJugador>(`/eventos/jugador/${id}`)
export const inscribirmeEvento = (id: string) => data<EventoJugador>(`/eventos/jugador/${id}/inscribirme`, post())
export const buscarAcompanante = (id: string, dni: string) =>
  data<BuscarAcompananteResult>(`/eventos/jugador/${id}/acompanante?dni=${encodeURIComponent(dni)}`)
export const agregarAcompanante = (id: string, dni: string) =>
  data<EventoJugador>(`/eventos/jugador/${id}/acompanante`, post({ dni }))
export const avisarPago = (id: string, inscId: string, body: { titular_transferencia: string; monto: number }) =>
  data<EventoJugador>(`/eventos/jugador/${id}/inscripciones/${inscId}/avisar-pago`, post(body))

// ── Puerta (verificador) ────────────────────────────────────────────────
export const getEventosPuerta = () => data<EventoPuerta[]>('/eventos/puerta')
export const getListaPuerta = (id: string, desde?: string) =>
  data<ListaPuerta>(`/eventos/puerta/${id}/lista${desde ? `?desde=${encodeURIComponent(desde)}` : ''}`)
export const enviarIngresos = (id: string, ingresos: { dni: string; escaneado_at?: string }[]) =>
  data<IngresoResultado[]>(`/eventos/puerta/${id}/ingresos`, post({ ingresos }))
