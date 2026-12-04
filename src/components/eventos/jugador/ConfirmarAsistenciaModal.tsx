'use client'

import { useEffect } from 'react'
import { createPortal } from 'react-dom'

interface ConfirmarAsistenciaModalProps {
  open: boolean
  loading: boolean
  onConfirm: () => void
  onClose: () => void
}

// Big centered confirmation before signing up (S20).
export default function ConfirmarAsistenciaModal({ open, loading, onConfirm, onClose }: ConfirmarAsistenciaModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, loading, onClose])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !loading && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmar-asistencia-titulo"
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-800 p-6 shadow-2xl text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 size-20 rounded-full bg-primary/10 flex items-center justify-center">
          <span className="material-symbols-outlined text-5xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
            celebration
          </span>
        </div>
        <h2 id="confirmar-asistencia-titulo" className="text-2xl font-bold text-slate-900 dark:text-white leading-tight">
          ¿Confirmás que vas a asistir?
        </h2>
        <p className="mt-2 text-base text-slate-600 dark:text-slate-300">Si después no podés ir, avisale al club.</p>
        <div className="mt-6 space-y-2">
          <button
            onClick={onConfirm}
            disabled={loading}
            className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-xl bg-primary text-white text-lg font-bold shadow-sm transition-all active:scale-[0.98] disabled:opacity-60"
          >
            {loading && <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            Sí, voy a ir
          </button>
          <button
            onClick={onClose}
            disabled={loading}
            className="w-full min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white text-base font-bold"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
