'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import EventoWizard from '@/components/eventos/club/EventoWizard'
import { EVENTOS_BASE } from '@/components/eventos/club/shared'
import { ErrorNote, ListSkeleton, compactSecondaryBtnCls, errMsg } from '@/components/club/puntos/ui'
import { getEventoClub, type Evento } from '@/lib/eventosApi'

export default function ClubEditarEventoPage() {
  const { id } = useParams<{ id: string }>()
  const [evento, setEvento] = useState<Evento | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getEventoClub(id)
      .then(e => {
        if (!cancelled) setEvento(e)
      })
      .catch(e => {
        if (!cancelled) setError(errMsg(e, 'No se pudo cargar el evento'))
      })
    return () => {
      cancelled = true
    }
  }, [id])

  if (error) {
    return (
      <div className="space-y-4">
        <ErrorNote message={error} />
        <Link href={EVENTOS_BASE} className={compactSecondaryBtnCls}>
          Volver a eventos
        </Link>
      </div>
    )
  }
  if (!evento) return <ListSkeleton rows={3} className="h-24" />
  return <EventoWizard key={evento.id} evento={evento} />
}
