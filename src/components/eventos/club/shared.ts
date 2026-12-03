import type { Evento, InscripcionEstado, InscripcionStaff, InscripcionTipo, MedioPago } from '@/lib/eventosApi'

export const EVENTOS_BASE = '/dashboard/club/eventos'

/** Payment methods the club can record (S35, S41). */
export const MEDIOS: { id: MedioPago; label: string; icon: string }[] = [
  { id: 'efectivo', label: 'Efectivo', icon: 'payments' },
  { id: 'transferencia', label: 'Transferencia', icon: 'account_balance' },
]

/** "12 / 200" or "12 · sin límite" (S40). */
export function cupoTexto(evento: Pick<Evento, 'cupo_ocupado' | 'cupo_maximo'>): string {
  const ocupado = evento.cupo_ocupado ?? 0
  return evento.cupo_maximo != null ? `${ocupado} / ${evento.cupo_maximo}` : `${ocupado} · sin límite`
}

export const tipoLabel: Record<InscripcionTipo, string> = {
  jugador: 'Jugador',
  general: 'General',
  acompanante: 'Acompañante',
}

export const estadoBadge: Record<InscripcionEstado, { label: string; cls: string }> = {
  habilitado: {
    label: 'Confirmado',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  pendiente_pago: {
    label: 'Falta pagar',
    cls: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  },
  pago_informado: {
    label: 'Por revisar',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  },
  pendiente_confirmacion: {
    label: 'Falta confirmar',
    cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  },
  rechazado: {
    label: 'Rechazado',
    cls: 'bg-slate-200 text-slate-500 line-through dark:bg-slate-700 dark:text-slate-400',
  },
}

export function formatPesos(n: number): string {
  return `$${Math.round(n).toLocaleString('es-AR')}`
}

export function formatMonto(n: number): string {
  return n > 0 ? formatPesos(n) : 'Gratis'
}

/** "21:43" from an ISO timestamp. */
export function formatHoraIso(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

export function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'evento'
  )
}

export function invitacionFileName(evento: Pick<Evento, 'titulo'>, insc: Pick<InscripcionStaff, 'dni'>): string {
  return `invitacion-${slugify(evento.titulo)}-${insc.dni}.pdf`
}

/** "Descargar todas": one PDF, one page per invitation (S34). */
export function invitacionesFileName(evento: Pick<Evento, 'titulo'>): string {
  return `invitaciones-${slugify(evento.titulo)}.pdf`
}

/** Labels the backend stores when the club marks an unreported payment (S35). */
const ORIGEN_REGISTRADO_POR_CLUB: Record<string, string> = {
  'Efectivo (registrado por el club)': 'Pagó en efectivo',
  'Transferencia (registrada por el club)': 'Pagó por transferencia (marcado por el club)',
}

/** How a confirmed paid ticket was paid, for the panel rows (S35). */
export function origenPago(insc: Pick<InscripcionStaff, 'estado' | 'monto' | 'pago_titular'>): string | null {
  if (insc.estado !== 'habilitado' || insc.monto <= 0 || !insc.pago_titular) return null
  return ORIGEN_REGISTRADO_POR_CLUB[insc.pago_titular] ?? `Transfirió a nombre de ${insc.pago_titular}`
}

/** Waits until every <img> inside the element finished loading (or failed). */
export async function waitForImages(el: HTMLElement): Promise<void> {
  const imgs = Array.from(el.querySelectorAll('img'))
  await Promise.all(
    imgs.map(img =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>(resolve => {
            img.addEventListener('load', () => resolve(), { once: true })
            img.addEventListener('error', () => resolve(), { once: true })
          })
    )
  )
}
