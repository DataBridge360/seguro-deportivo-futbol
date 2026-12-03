'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import SafeImage from '@/components/ui/SafeImage'
import { formatFechaEvento, formatHoraEvento } from '@/components/eventos/InvitacionCard'
import { EmptyState, ErrorNote, ListSkeleton, compactSecondaryBtnCls, errMsg, primaryBtnCls } from '@/components/club/puntos/ui'
import { getEventosClub, type Evento } from '@/lib/eventosApi'
import { EVENTOS_BASE, cupoTexto } from './shared'

function EventoCard({ evento }: { evento: Evento }) {
  const r = evento.resumen
  const finalizado = !!evento.finalizado_at
  return (
    <Link
      href={`${EVENTOS_BASE}/${evento.id}`}
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-shadow hover:shadow-md dark:bg-slate-800 ${
        r.pagos_informados > 0 ? 'border-amber-400 dark:border-amber-500/60' : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-700">
        <SafeImage
          src={evento.imagen_url}
          alt=""
          icon="celebration"
          iconClassName="text-5xl"
          className={`h-full w-full object-cover ${finalizado ? 'opacity-60 grayscale' : ''}`}
        />
        {(finalizado || evento.inscripciones_pausadas) && (
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {finalizado && <span className="rounded-full bg-slate-900/80 px-2.5 py-1 text-xs font-bold text-white">Finalizado</span>}
            {evento.inscripciones_pausadas && (
              <span className="rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">Pausado</span>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div>
          <h2 className="line-clamp-2 text-lg font-bold text-slate-900 group-hover:text-primary dark:text-white">{evento.titulo}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {formatFechaEvento(evento.fecha.slice(0, 10))}
            {evento.hora ? ` · ${formatHoraEvento(evento.hora)}` : ''}
          </p>
        </div>
        <div className="mt-auto flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
            <span className="material-symbols-outlined text-base" aria-hidden>
              group
            </span>
            {r.total} anotados
          </span>
          {evento.cupo_maximo != null && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200"
              aria-label={`Cupo: ${cupoTexto(evento)}`}
            >
              <span className="material-symbols-outlined text-base" aria-hidden>
                confirmation_number
              </span>
              {evento.cupo_ocupado ?? 0}/{evento.cupo_maximo}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            {r.habilitados} confirmados
          </span>
          {r.pagos_informados > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">
              <span className="material-symbols-outlined text-base" aria-hidden>
                payments
              </span>
              {r.pagos_informados} por revisar
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}

/** Club events list (S13). Events with transfers to review stand out (D4). */
export default function EventosClubList() {
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    getEventosClub()
      .then(list => {
        if (!cancelled) setEventos(list)
      })
      .catch(e => {
        if (!cancelled) setError(errMsg(e, 'No se pudieron cargar los eventos'))
      })
    return () => {
      cancelled = true
    }
  }, [reload])

  const porRevisar = eventos?.reduce((acc, e) => acc + e.resumen.pagos_informados, 0) ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Eventos</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Fiestas y galas del club: anotados, pagos y entradas.</p>
        </div>
        <Link href={`${EVENTOS_BASE}/nuevo`} className={`${primaryBtnCls} w-full sm:w-auto`}>
          <span className="material-symbols-outlined">add</span>
          Crear evento
        </Link>
      </div>

      {porRevisar > 0 && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          <span className="material-symbols-outlined" aria-hidden>
            notifications_active
          </span>
          Tenés {porRevisar} {porRevisar === 1 ? 'pago' : 'pagos'} por revisar.
        </p>
      )}

      {error ? (
        <div className="space-y-3">
          <ErrorNote message={error} />
          <button
            type="button"
            onClick={() => {
              setError('')
              setEventos(null)
              setReload(n => n + 1)
            }}
            className={compactSecondaryBtnCls}
          >
            Reintentar
          </button>
        </div>
      ) : eventos === null ? (
        <ListSkeleton rows={2} className="h-64" />
      ) : eventos.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            icon="celebration"
            title="Todavía no hay eventos"
            hint="Creá el primero en unos pocos pasos: datos, imagen, precios e invitación."
          />
          <div className="flex justify-center">
            <Link href={`${EVENTOS_BASE}/nuevo`} className={primaryBtnCls}>
              <span className="material-symbols-outlined">add</span>
              Crear mi primer evento
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {eventos.map(e => (
            <EventoCard key={e.id} evento={e} />
          ))}
        </div>
      )}
    </div>
  )
}
