'use client'

import { useEffect, useRef, useState } from 'react'
import InvitacionCard, { descargarInvitacion } from '@/components/eventos/InvitacionCard'
import type { EventoJugador, MiEntrada } from '@/lib/eventosApi'

const CARD_WIDTH = 360
const CARD_HEIGHT = 640

interface EntradaTicketProps {
  evento: EventoJugador
  entrada: MiEntrada
  invitadoPor?: string | null
  onError: (message: string) => void
}

// Shows the 360×640 invitation scaled to the available width (CSS transform)
// and keeps an unscaled hidden copy so the downloaded PNG is always full size.
export default function EntradaTicket({ evento, entrada, invitadoPor, onError }: EntradaTicketProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [descargando, setDescargando] = useState(false)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setScale(Math.min(1, el.clientWidth / CARD_WIDTH))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const habilitada = entrada.estado === 'habilitado' && !!entrada.qr

  const handleDescargar = async () => {
    if (!exportRef.current) return
    setDescargando(true)
    try {
      // Plain ASCII file name ("entrada-ruben-flores"), like the club's invitation downloads.
      const nombre = entrada.nombre
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .toLowerCase()
      await descargarInvitacion(exportRef.current, `entrada-${nombre || entrada.dni}`)
    } catch {
      onError('No se pudo descargar la entrada. Probá de nuevo.')
    } finally {
      setDescargando(false)
    }
  }

  const cardProps = {
    titulo: evento.titulo,
    fecha: evento.fecha,
    hora: evento.hora,
    ubicacion: evento.ubicacion,
    fondoUrl: evento.fondo_url,
    nombre: entrada.nombre,
    dni: entrada.dni,
    tipo: entrada.tipo,
    estado: entrada.estado,
    qr: entrada.qr,
    invitadoPor: invitadoPor ?? null,
  }

  return (
    <div className="relative space-y-3">
      <div ref={containerRef} className="w-full">
        <div className="mx-auto" style={{ width: CARD_WIDTH * scale, height: CARD_HEIGHT * scale }}>
          <div style={{ width: CARD_WIDTH, height: CARD_HEIGHT, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <InvitacionCard {...cardProps} />
          </div>
        </div>
      </div>

      {/* Unscaled copy used only for the PNG download */}
      <div aria-hidden className="pointer-events-none absolute left-0 top-0 h-0 w-0 overflow-hidden">
        <InvitacionCard ref={exportRef} {...cardProps} />
      </div>

      {habilitada && (
        <button
          onClick={handleDescargar}
          disabled={descargando}
          className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-primary text-white text-base font-bold shadow-sm transition-all active:scale-[0.98] disabled:opacity-60"
        >
          {descargando ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <span className="material-symbols-outlined text-xl">download</span>
          )}
          Descargar entrada
        </button>
      )}
    </div>
  )
}
