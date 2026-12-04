'use client'

import { useRef, useState } from 'react'
import InvitacionCard, { descargarInvitacion } from '@/components/eventos/InvitacionCard'
import type { EventoJugador, MiEntrada } from '@/lib/eventosApi'

interface DescargarEntradaProps {
  evento: EventoJugador
  entrada: MiEntrada
  invitadoPor?: string | null
  onError: (message: string) => void
  className?: string
}

/** Plain ASCII file name ("entrada-ruben-flores"), like the club's invitation downloads. */
function fileName(entrada: MiEntrada): string {
  const nombre = entrada.nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase()
  return `entrada-${nombre || entrada.dni}.pdf`
}

// "Descargar entrada" button (S23, S34): keeps an unscaled hidden copy of the
// 360×640 invitation so the PDF is always full size, whatever the screen.
export default function DescargarEntrada({ evento, entrada, invitadoPor, onError, className = '' }: DescargarEntradaProps) {
  const exportRef = useRef<HTMLDivElement>(null)
  const [descargando, setDescargando] = useState(false)

  if (entrada.estado !== 'habilitado' || !entrada.qr) return null

  const handleDescargar = async () => {
    if (!exportRef.current || descargando) return
    setDescargando(true)
    try {
      await descargarInvitacion(exportRef.current, fileName(entrada))
    } catch {
      onError('No se pudo descargar la entrada. Probá de nuevo.')
    } finally {
      setDescargando(false)
    }
  }

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={handleDescargar}
        disabled={descargando}
        className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-xl bg-primary px-3 text-white text-base font-bold shadow-sm transition-all active:scale-[0.98] disabled:opacity-60"
      >
        {descargando ? (
          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
        ) : (
          <span className="material-symbols-outlined text-xl">download</span>
        )}
        Descargar entrada
      </button>

      {/* Unscaled copy used only for the PDF download */}
      <div aria-hidden className="pointer-events-none absolute left-0 top-0 h-0 w-0 overflow-hidden">
        <InvitacionCard
          ref={exportRef}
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
  )
}
