'use client'

import { useState } from 'react'
import {
  agregarAcompanante,
  buscarAcompanante,
  type BuscarAcompananteResult,
  type EventoJugador,
} from '@/lib/eventosApi'
import { formatPrecio } from './utils'

interface SumarAcompananteProps {
  eventoId: string
  precioAcompanante: number
  onUpdated: (evento: EventoJugador) => void
  /**
   * Button sized for the top action row (S33): shares the row while closed,
   * the search panel takes the full row width when open.
   */
  compact?: boolean
}

// Add one companion by exact DNI (S21, D3).
export default function SumarAcompanante({ eventoId, precioAcompanante, onUpdated, compact = false }: SumarAcompananteProps) {
  const [abierto, setAbierto] = useState(false)
  const [dni, setDni] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [agregando, setAgregando] = useState(false)
  const [resultado, setResultado] = useState<BuscarAcompananteResult | null>(null)
  const [error, setError] = useState('')

  const handleBuscar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (dni.length < 6 || buscando) return
    setBuscando(true)
    setError('')
    setResultado(null)
    try {
      setResultado(await buscarAcompanante(eventoId, dni))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo buscar')
    } finally {
      setBuscando(false)
    }
  }

  const handleAgregar = async () => {
    if (agregando) return
    setAgregando(true)
    setError('')
    try {
      const updated = await agregarAcompanante(eventoId, dni)
      onUpdated(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar')
    } finally {
      setAgregando(false)
    }
  }

  if (!abierto) {
    return (
      <button
        onClick={() => setAbierto(true)}
        className={`${
          compact ? 'flex-1 min-w-[150px] min-h-[52px] rounded-xl px-3' : 'w-full min-h-[56px] rounded-2xl'
        } flex items-center justify-center gap-2 border-2 border-dashed border-primary/40 bg-primary/5 text-primary text-base font-bold transition-all active:scale-[0.98]`}
      >
        <span className="material-symbols-outlined text-2xl">person_add</span>
        Sumar acompañante
      </button>
    )
  }

  const nombreEncontrado =
    resultado?.encontrado ? `${resultado.nombre} ${resultado.apellido_inicial.replace(/\.$/, '')}.` : ''

  return (
    <div className="basis-full w-full rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-base font-bold text-slate-900 dark:text-white">
          <span className="material-symbols-outlined text-xl text-primary">person_add</span>
          Sumar acompañante
        </p>
        <button
          onClick={() => {
            setAbierto(false)
            setDni('')
            setResultado(null)
            setError('')
          }}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          aria-label="Cerrar"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
      </div>

      <form onSubmit={handleBuscar} className="flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={dni}
          maxLength={9}
          onChange={(e) => {
            setDni(e.target.value.replace(/\D/g, ''))
            setResultado(null)
            setError('')
          }}
          placeholder="DNI"
          className="flex-1 min-w-0 min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="submit"
          disabled={dni.length < 6 || buscando}
          className="shrink-0 min-h-[48px] px-4 flex items-center justify-center gap-1.5 rounded-xl bg-primary text-white text-base font-bold disabled:opacity-50"
        >
          {buscando ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <span className="material-symbols-outlined text-xl">search</span>
          )}
          Buscar
        </button>
      </form>

      {resultado?.encontrado && (
        <div className="rounded-xl bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 p-3 space-y-3">
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-full bg-green-500 text-white flex items-center justify-center text-lg font-bold shrink-0">
              {resultado.nombre.trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold text-slate-900 dark:text-white truncate">{nombreEncontrado}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">Entrada {formatPrecio(precioAcompanante)}</p>
            </div>
          </div>
          <button
            onClick={handleAgregar}
            disabled={agregando}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-green-600 text-white text-base font-bold disabled:opacity-60"
          >
            {agregando ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <span className="material-symbols-outlined text-xl">add</span>
            )}
            Agregar
          </button>
        </div>
      )}

      {resultado && !resultado.encontrado && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3">
          <span className="material-symbols-outlined text-xl text-amber-500 shrink-0">person_off</span>
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
            No está registrado en la app. Tiene que descargarla y registrarse.
          </p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 p-3">
          <span className="material-symbols-outlined text-xl text-red-500 shrink-0">error</span>
          <p className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}
    </div>
  )
}
