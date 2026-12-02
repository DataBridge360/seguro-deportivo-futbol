'use client'

import { useParams } from 'next/navigation'
import EventoPanel from '@/components/eventos/club/EventoPanel'

export default function ClubEventoPanelPage() {
  const { id } = useParams<{ id: string }>()
  return <EventoPanel key={id} id={id} />
}
