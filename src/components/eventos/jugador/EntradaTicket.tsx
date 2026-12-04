'use client'

import { useEffect, useRef, useState } from 'react'
import InvitacionCard from '@/components/eventos/InvitacionCard'
import type { EventoJugador, MiEntrada } from '@/lib/eventosApi'
import DescargarEntrada from './DescargarEntrada'

const CARD_WIDTH = 360
const CARD_HEIGHT = 640

interface EntradaTicketProps {
  evento: EventoJugador
  entrada: MiEntrada
  invitadoPor?: string | null
  onError: (message: string) => void
  /** Show "Descargar entrada" under the card. Off when the page already offers it at the top (S33). */
  descargable?: boolean
}

// Shows the 360×640 invitation scaled to the available width (CSS transform).
// The download (PDF, S34) renders its own unscaled copy.
export default function EntradaTicket({ evento, entrada, invitadoPor, onError, descargable = true }: EntradaTicketProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setScale(Math.min(1, el.clientWidth / CARD_WIDTH))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="space-y-3">
      <div ref={containerRef} className="w-full">
        <div className="mx-auto" style={{ width: CARD_WIDTH * scale, height: CARD_HEIGHT * scale }}>
          <div style={{ width: CARD_WIDTH, height: CARD_HEIGHT, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <InvitacionCard
              titulo={evento.titulo}
              fecha={evento.fecha}
              hora={evento.hora}
              ubicacion={evento.ubicacion}
              fondoUrl={evento.fondo_url}
              nombre={entrada.nombre}
              dni={entrada.dni}
              tipo={entrada.tipo}
              estado={entrada.estado}
              qr={entrada.qr}
              invitadoPor={invitadoPor ?? null}
            />
          </div>
        </div>
      </div>

      {descargable && <DescargarEntrada evento={evento} entrada={entrada} invitadoPor={invitadoPor} onError={onError} />}
    </div>
  )
}
