'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import SafeImage from '@/components/ui/SafeImage'
import { getEventosJugador, type EventoJugador } from '@/lib/eventosApi'
import { formatFechaEvento, formatHoraEvento } from '@/components/eventos/InvitacionCard'
import EstadoBadge from '@/components/eventos/jugador/EstadoBadge'
import { bloqueoInscripcion, formatPrecio } from '@/components/eventos/jugador/utils'

/** "Ver evento", or why signing up is closed (S40, S44). */
/** Once inside, the price is the person's own ticket, never the generic one (S46). */
function precioDe(evento: EventoJugador): number {
  return evento.mi_inscripcion ? Number(evento.mi_inscripcion.monto) : evento.precio
}

function SinInscripcion({ evento }: { evento: EventoJugador }) {
  const bloqueo = bloqueoInscripcion(evento)
  if (!bloqueo) return <span className="text-sm font-semibold text-primary">Ver evento</span>
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
      <span className="material-symbols-outlined text-lg">{bloqueo.icon}</span>
      {bloqueo.titulo}
    </span>
  )
}

export default function EventosJugadorPage() {
  const [eventos, setEventos] = useState<EventoJugador[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchEventos = useCallback(async () => {
    try {
      setEventos(await getEventosJugador())
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los eventos')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchEventos()
    window.addEventListener('focus', fetchEventos)
    return () => window.removeEventListener('focus', fetchEventos)
  }, [fetchEventos])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto pb-6">
      <div className="-mx-3 -mt-4 md:-mx-4 md:-mt-8 mb-2">
        <div className="bg-gradient-to-b from-primary/10 to-transparent dark:from-primary/5 pt-2 pb-6 px-4">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Eventos</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
            {eventos.length === 0 ? 'Sin eventos' : `${eventos.length} evento${eventos.length !== 1 ? 's' : ''}`}
          </p>
        </div>
      </div>

      {error ? (
        <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-5 text-center">
          <span className="material-symbols-outlined text-3xl text-red-400 mb-2 block">error</span>
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          <button
            onClick={() => {
              setLoading(true)
              fetchEventos()
            }}
            className="mt-3 min-h-[44px] px-4 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-lg transition-colors"
          >
            Reintentar
          </button>
        </div>
      ) : eventos.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-10 text-center">
          <span className="material-symbols-outlined text-5xl text-slate-300 dark:text-slate-600">celebration</span>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-3">No hay eventos por ahora</p>
        </div>
      ) : (
        <div className="space-y-4">
          {eventos.map((evento) => (
            <Link
              key={evento.id}
              href={`/dashboard/jugador/eventos/${evento.id}`}
              className="block bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-sm transition-all active:scale-[0.98] hover:shadow-md"
            >
              <SafeImage
                src={evento.imagen_url}
                alt={evento.titulo}
                icon="celebration"
                iconClassName="text-5xl"
                className="w-full aspect-[16/9] object-cover"
                loading="lazy"
              />
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">{evento.titulo}</h2>
                  <span
                    className={`shrink-0 text-base font-black ${
                      precioDe(evento) > 0 ? 'text-slate-900 dark:text-white' : 'text-green-600 dark:text-green-400'
                    }`}
                  >
                    {formatPrecio(precioDe(evento))}
                  </span>
                </div>
                <div className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-lg text-slate-400">calendar_today</span>
                    {formatFechaEvento(evento.fecha)}
                    {evento.hora ? ` · ${formatHoraEvento(evento.hora)}` : ''}
                  </p>
                  {evento.ubicacion && (
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-lg text-slate-400">location_on</span>
                      <span className="truncate">{evento.ubicacion}</span>
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                  {evento.mi_inscripcion ? (
                    <EstadoBadge estado={evento.mi_inscripcion.estado} />
                  ) : (
                    <SinInscripcion evento={evento} />
                  )}
                  <span className="material-symbols-outlined text-primary text-xl">chevron_right</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
