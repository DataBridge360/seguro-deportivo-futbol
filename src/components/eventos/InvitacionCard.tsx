'use client'

import { forwardRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import type { InscripcionEstado, InscripcionTipo } from '@/lib/eventosApi'

// Invitation ("boarding pass") for an event: background image chosen by the
// club, event data and a big QR `${dni}-${eventoId}` (spec S8/S9). The QR is
// shown only when the ticket is enabled (decision D1); otherwise the card
// shows the pending state instead.
//
// Fixed 9:16 layout (360×640 CSS px) so the club's background crop (same
// aspect) matches and the downloaded PDF looks the same on every device.

export const INVITACION_ASPECT = 9 / 16
export const INVITACION_FONDO_SIZE = { width: 1080, height: 1920 }

export interface InvitacionCardProps {
  titulo: string
  fecha: string // YYYY-MM-DD
  hora: string | null
  ubicacion: string | null
  fondoUrl: string | null
  nombre: string
  dni: string
  tipo: InscripcionTipo
  estado: InscripcionEstado
  /** `${dni}-${eventoId}` when enabled, otherwise null. */
  qr: string | null
  invitadoPor?: string | null
}

const tipoLabel: Record<InscripcionTipo, string> = {
  jugador: 'Jugador',
  general: 'Invitado',
  acompanante: 'Acompañante',
}

const estadoPendiente: Partial<Record<InscripcionEstado, string>> = {
  pendiente_confirmacion: 'Falta confirmar asistencia',
  pendiente_pago: 'Pago pendiente',
  pago_informado: 'Pago en revisión',
  rechazado: 'Entrada anulada',
}

export function formatFechaEvento(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const txt = date.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}

export function formatHoraEvento(hora: string | null): string {
  return hora ? `${hora.slice(0, 5)} h` : ''
}

const InvitacionCard = forwardRef<HTMLDivElement, InvitacionCardProps>(function InvitacionCard(props, ref) {
  const { titulo, fecha, hora, ubicacion, fondoUrl, nombre, dni, tipo, estado, qr, invitadoPor } = props
  const habilitada = estado === 'habilitado' && !!qr

  return (
    <div
      ref={ref}
      className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-xl"
      style={{ width: 360, height: 640 }}
    >
      {fondoUrl && (
        // html2canvas needs a plain <img> with CORS (not next/image)
        <img src={fondoUrl} alt="" crossOrigin="anonymous" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/30 to-black/80" />

      <div className="relative flex h-full flex-col items-center px-6 py-7 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/80">Invitación</p>
        <h2 className="mt-1 text-2xl font-bold leading-tight">{titulo}</h2>
        <p className="mt-2 text-sm font-medium text-white/90">
          {formatFechaEvento(fecha)}
          {hora ? ` · ${formatHoraEvento(hora)}` : ''}
        </p>
        {ubicacion && <p className="text-sm text-white/80">{ubicacion}</p>}

        <div className="my-auto flex items-center justify-center rounded-3xl bg-white p-4 shadow-lg" style={{ width: 240, height: 240 }}>
          {habilitada ? (
            <QRCodeSVG value={qr} size={208} level="M" />
          ) : (
            <div className="flex flex-col items-center gap-2 text-red-600">
              <span className="material-symbols-outlined text-5xl">pending</span>
              <p className="text-base font-bold">{estadoPendiente[estado] ?? 'Pendiente'}</p>
              <p className="text-xs text-slate-500">El QR aparece cuando tu entrada esté confirmada</p>
            </div>
          )}
        </div>

        <div className="w-full rounded-2xl bg-white/15 px-4 py-3 backdrop-blur-sm">
          <p className="text-lg font-bold leading-tight">{nombre}</p>
          <p className="text-sm text-white/85">
            DNI {dni} · {tipoLabel[tipo]}
          </p>
          {invitadoPor && <p className="text-xs text-white/75">Invitado por {invitadoPor}</p>}
        </div>
      </div>
    </div>
  )
})

export default InvitacionCard

/** PDF page in mm with the card's 9:16 aspect; the card image fills it edge to edge (S34). */
export const INVITACION_PDF_PAGE = { width: 90, height: 160 }

export interface InvitacionesPdf {
  /** Captures a rendered card element as a new page. */
  agregar: (el: HTMLElement) => Promise<void>
  /** Downloads the PDF (adds `.pdf` when missing). */
  guardar: (fileName: string) => void
}

function pdfFileName(fileName: string): string {
  return fileName.replace(/\.(png|pdf)$/i, '') + '.pdf'
}

/**
 * Builds one PDF with one page per invitation (S34), with the same
 * html2canvas approach as the team PDFs. Cards are added one by one so the
 * club panel can render them offscreen in sequence.
 */
export async function crearPdfInvitaciones(): Promise<InvitacionesPdf> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  const { width, height } = INVITACION_PDF_PAGE
  const pdf = new jsPDF({ unit: 'mm', format: [width, height], orientation: 'portrait' })
  let pages = 0
  return {
    async agregar(el) {
      // Same dark background as the card so the rounded corners blend in.
      const canvas = await html2canvas(el, { scale: 3, useCORS: true, backgroundColor: '#0f172a' })
      if (pages > 0) pdf.addPage([width, height], 'portrait')
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, width, height)
      pages++
    },
    guardar(fileName) {
      pdf.save(pdfFileName(fileName))
    },
  }
}

/** Downloads several rendered cards as a single multi-page PDF (S34). */
export async function descargarInvitacionesPdf(els: HTMLElement[], fileName: string): Promise<void> {
  const pdf = await crearPdfInvitaciones()
  for (const el of els) await pdf.agregar(el)
  pdf.guardar(fileName)
}

/** Downloads one rendered card as a one-page PDF (S34). */
export async function descargarInvitacion(el: HTMLElement, fileName: string): Promise<void> {
  await descargarInvitacionesPdf([el], fileName)
}
