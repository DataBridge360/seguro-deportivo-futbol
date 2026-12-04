'use client'

import { useState } from 'react'
import { avisarPago, type DatosPago, type EventoJugador, type MiEntrada } from '@/lib/eventosApi'
import { formatMonto } from './utils'

interface PagoPendienteProps {
  eventoId: string
  entrada: MiEntrada
  datosPago: DatosPago | null
  /** Short label of whose ticket this is, e.g. "Tu entrada" or the companion's name. */
  titulo?: string
  onUpdated: (evento: EventoJugador) => void
  onError: (message: string) => void
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-base font-bold text-slate-900 dark:text-white break-all">{value}</p>
      </div>
      <button
        onClick={copy}
        className={`shrink-0 min-h-[44px] min-w-[44px] px-3 flex items-center justify-center gap-1 rounded-xl text-sm font-semibold transition-colors ${
          copied
            ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300'
            : 'bg-primary/10 text-primary hover:bg-primary/20'
        }`}
        aria-label={`Copiar ${label}`}
      >
        <span className="material-symbols-outlined text-lg">{copied ? 'check' : 'content_copy'}</span>
        {copied ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-base font-bold text-slate-900 dark:text-white break-words">{value}</p>
    </div>
  )
}

// Payment state for a paid ticket (S22, S24). Everything comes from the API so
// the transfer data is visible again whenever the user comes back.
export default function PagoPendiente({ eventoId, entrada, datosPago, titulo, onUpdated, onError }: PagoPendienteProps) {
  const [showForm, setShowForm] = useState(false)
  const [titular, setTitular] = useState('')
  const [monto, setMonto] = useState(String(Math.round(Number(entrada.monto) || 0)))
  const [enviando, setEnviando] = useState(false)

  if (entrada.estado === 'pago_informado') {
    return (
      <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4">
        <div className="flex items-center gap-3">
          <span className="material-symbols-outlined text-3xl text-amber-500" style={{ fontVariationSettings: "'FILL' 1" }}>
            hourglass_top
          </span>
          <div className="min-w-0">
            {titulo && <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">{titulo}</p>}
            <p className="text-base font-bold text-amber-800 dark:text-amber-200">Pago en revisión</p>
            <p className="text-sm text-amber-700 dark:text-amber-300">El club lo está verificando</p>
          </div>
        </div>
        {(entrada.pago_titular || entrada.pago_monto) && (
          <p className="mt-3 text-sm text-amber-800 dark:text-amber-200">
            Avisaste: {entrada.pago_titular}
            {entrada.pago_monto ? ` · ${formatMonto(entrada.pago_monto)}` : ''}
          </p>
        )}
      </div>
    )
  }

  if (entrada.estado !== 'pendiente_pago') return null

  const montoNumero = Number(monto)
  const puedeEnviar = titular.trim().length > 1 && Number.isFinite(montoNumero) && montoNumero > 0 && !enviando

  const handleAvisar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!puedeEnviar) return
    setEnviando(true)
    try {
      const updated = await avisarPago(eventoId, entrada.id, {
        titular_transferencia: titular.trim(),
        monto: montoNumero,
      })
      setShowForm(false)
      onUpdated(updated)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo avisar el pago')
    } finally {
      setEnviando(false)
    }
  }

  const hayDatos = !!datosPago && !!(datosPago.banco || datosPago.cbu || datosPago.alias || datosPago.titular)

  return (
    <div className="rounded-2xl border-2 border-red-300 dark:border-red-500/40 bg-white dark:bg-slate-800 overflow-hidden">
      {/* Red pending state */}
      <div className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 px-4 py-3">
        <span className="material-symbols-outlined text-3xl text-red-500" style={{ fontVariationSettings: "'FILL' 1" }}>
          error
        </span>
        <div className="min-w-0">
          {titulo && <p className="text-xs font-semibold uppercase tracking-wide text-red-700 dark:text-red-300">{titulo}</p>}
          <p className="text-lg font-black text-red-600 dark:text-red-400 leading-tight">
            Pago pendiente {formatMonto(entrada.monto)}
          </p>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Transfer data */}
        {hayDatos ? (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 space-y-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <span className="material-symbols-outlined text-lg text-primary">account_balance</span>
              Transferí a
            </p>
            {datosPago!.banco && <InfoRow label="Banco" value={datosPago!.banco} />}
            {datosPago!.cbu && <CopyRow label="CBU / CVU" value={datosPago!.cbu} />}
            {datosPago!.alias && <CopyRow label="Alias" value={datosPago!.alias} />}
            {datosPago!.titular && <InfoRow label="Titular" value={datosPago!.titular} />}
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-300">Pedile los datos de pago al club.</p>
        )}

        {showForm ? (
          <form onSubmit={handleAvisar} className="space-y-3">
            <label className="block">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                ¿A nombre de quién está la transferencia?
              </span>
              <input
                type="text"
                value={titular}
                onChange={(e) => setTitular(e.target.value)}
                autoComplete="name"
                className="mt-1 w-full min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="Nombre y apellido"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">Monto enviado</span>
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base font-bold text-slate-500">$</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value.replace(/\D/g, ''))}
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 pl-7 pr-3 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={enviando}
                className="flex-1 min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white text-base font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!puedeEnviar}
                className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-primary text-white text-base font-bold disabled:opacity-50"
              >
                {enviando && <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                Enviar
              </button>
            </div>
          </form>
        ) : (
          <button
            onClick={() => setShowForm(true)}
            className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-xl bg-primary text-white text-base font-bold shadow-sm transition-all active:scale-[0.98]"
          >
            <span className="material-symbols-outlined text-xl">send_money</span>
            Avisar pago
          </button>
        )}
      </div>
    </div>
  )
}
