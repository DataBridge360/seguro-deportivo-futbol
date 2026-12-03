import type { EventoJugador, InscripcionEstado } from '@/lib/eventosApi'

export interface BloqueoInscripcion {
  titulo: string
  detalle: string
  icon: string
}

/** Why nobody new can sign up or add a companion right now (S40, S44); null when open. */
export function bloqueoInscripcion(
  evento: Pick<EventoJugador, 'inscripciones_pausadas' | 'cupo_lleno'>
): BloqueoInscripcion | null {
  if (evento.inscripciones_pausadas) {
    return { titulo: 'Inscripciones pausadas', detalle: 'Por ahora no se puede anotar nadie más.', icon: 'pause_circle' }
  }
  if (evento.cupo_lleno) {
    return { titulo: 'Cupo completo', detalle: 'Ya no quedan lugares.', icon: 'event_busy' }
  }
  return null
}

export function formatPrecio(monto: number): string {
  return monto > 0 ? `$${Number(monto).toLocaleString('es-AR')}` : 'Gratis'
}

export function formatMonto(monto: number): string {
  return `$${Number(monto).toLocaleString('es-AR')}`
}

export const estadoBadge: Record<InscripcionEstado, { label: string; icon: string; className: string }> = {
  habilitado: {
    label: 'Entrada lista',
    icon: 'check_circle',
    className: 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300',
  },
  pendiente_confirmacion: {
    label: 'Falta confirmar',
    icon: 'schedule',
    className: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  },
  pendiente_pago: {
    label: 'Pago pendiente',
    icon: 'error',
    className: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  },
  pago_informado: {
    label: 'Pago en revisión',
    icon: 'hourglass_top',
    className: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  },
  rechazado: {
    label: 'Entrada anulada',
    icon: 'block',
    className: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  },
}

/** States where the person still owes (or reported) a payment. */
export function necesitaPago(estado: InscripcionEstado): boolean {
  return estado === 'pendiente_pago' || estado === 'pago_informado'
}
