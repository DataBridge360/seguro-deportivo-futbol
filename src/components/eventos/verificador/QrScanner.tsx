'use client'

// Full-screen camera QR reader. Adapted from components/club/VerificarQRSection:
// environment camera + BarcodeDetector, with jsQR as fallback.
// The camera is released as soon as a code is read or the screen closes.
import { useEffect, useRef } from 'react'
import jsQR from 'jsqr'

interface Props {
  onDetect: (value: string) => void
  onClose: () => void
  onManual: () => void
  onError: (message: string) => void
}

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> }

export default function QrScanner({ onDetect, onClose, onManual, onError }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const callbacks = useRef({ onDetect, onError })

  useEffect(() => {
    callbacks.current = { onDetect, onError }
  }, [onDetect, onError])

  useEffect(() => {
    let active = true
    let stream: MediaStream | null = null
    let frame: number | null = null
    let detector: Detector | null = null
    let canvas: HTMLCanvasElement | null = null

    const stop = () => {
      active = false
      if (frame !== null) cancelAnimationFrame(frame)
      frame = null
      stream?.getTracks().forEach((t) => t.stop())
      stream = null
    }

    const readFrame = async (video: HTMLVideoElement): Promise<string | null> => {
      if (detector) {
        const codes = await detector.detect(video)
        return codes.length > 0 ? codes[0].rawValue : null
      }
      canvas = canvas ?? document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx || !canvas.width || !canvas.height) return null
      ctx.drawImage(video, 0, 0)
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
      return jsQR(img.data, img.width, img.height)?.data ?? null
    }

    const scan = async () => {
      const video = videoRef.current
      if (!active || !video) return
      if (video.readyState >= 2) {
        try {
          const value = await readFrame(video)
          if (!active) return
          if (value) {
            stop()
            callbacks.current.onDetect(value.trim())
            return
          }
        } catch {
          // A failing native detector falls back to jsQR; other frame errors are ignored.
          detector = null
        }
      }
      if (active) frame = requestAnimationFrame(scan)
    }

    if ('BarcodeDetector' in window) {
      try {
        const Ctor = (window as any).BarcodeDetector
        detector = new Ctor({ formats: ['qr_code'] }) as Detector
      } catch {
        detector = null
      }
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      callbacks.current.onError('Este celular no permite usar la cámara. Ingresá el DNI.')
      return stop
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        if (!active) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream = s
        const video = videoRef.current
        if (!video) return
        video.srcObject = s
        video.play().catch(() => {})
        frame = requestAnimationFrame(scan)
      })
      .catch(() => {
        if (active) callbacks.current.onError('No se pudo abrir la cámara. Ingresá el DNI.')
      })

    return stop
  }, [])

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white">
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" muted playsInline />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative size-64 max-w-[75vw] max-h-[75vw]">
            <div className="absolute left-0 top-0 size-10 rounded-tl-2xl border-l-4 border-t-4 border-white" />
            <div className="absolute right-0 top-0 size-10 rounded-tr-2xl border-r-4 border-t-4 border-white" />
            <div className="absolute bottom-0 left-0 size-10 rounded-bl-2xl border-b-4 border-l-4 border-white" />
            <div className="absolute bottom-0 right-0 size-10 rounded-br-2xl border-b-4 border-r-4 border-white" />
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar cámara"
          className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex size-14 items-center justify-center rounded-full bg-black/60 active:scale-95"
        >
          <span className="material-symbols-outlined text-3xl">close</span>
        </button>
        <p className="absolute inset-x-0 bottom-6 text-center text-lg font-semibold drop-shadow">
          Apuntá al QR de la entrada
        </p>
      </div>
      <div className="bg-black px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <button
          type="button"
          onClick={onManual}
          className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-white/15 text-lg font-bold active:scale-[0.98]"
        >
          <span className="material-symbols-outlined text-2xl">keyboard</span>
          Ingresar DNI
        </button>
      </div>
    </div>
  )
}
