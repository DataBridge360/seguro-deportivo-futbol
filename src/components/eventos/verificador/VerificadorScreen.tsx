'use client'

// Door verifier screen for the `verificador` role ("Seguridad"), mobile first (S26-S28).
import { useCallback, useEffect, useState } from 'react'
import { getEventosPuerta, type EventoPuerta, type IngresoResultado } from '@/lib/eventosApi'
import QrScanner from './QrScanner'
import ResultadoPuerta from './ResultadoPuerta'
import { usePuertaLista } from './usePuertaLista'
import { earlierServerIngreso, formatHora, normalizeDni, parseQr, type Verdict } from './logic'

const LS_EVENTO = 'verificador:evento'
const LS_EVENTOS = 'verificador:eventos'

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or disabled: the screen still works for this session.
  }
}

function formatFecha(evento: EventoPuerta): string {
  const [y, m, d] = evento.fecha.split('-').map(Number)
  const fecha = y && m && d
    ? new Date(y, m - 1, d).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
    : evento.fecha
  return evento.hora ? `${fecha} · ${evento.hora.slice(0, 5)}` : fecha
}

function vibrate(ok: boolean) {
  try {
    navigator.vibrate?.(ok ? 80 : [200, 80, 200])
  } catch {
    // Not supported.
  }
}

type Mode = 'home' | 'scan' | 'result'

export default function VerificadorScreen() {
  const [eventos, setEventos] = useState<EventoPuerta[] | null>(null)
  const [eventosOffline, setEventosOffline] = useState(false)
  const [evento, setEvento] = useState<EventoPuerta | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [mode, setMode] = useState<Mode>('home')
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [checking, setChecking] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualDni, setManualDni] = useState('')
  const [notice, setNotice] = useState('')

  // If the server reports an earlier entry for the person on screen, show it (D9).
  const onServerIngresos = useCallback((resultados: IngresoResultado[]) => {
    setVerdict((current) => {
      if (!current || current.kind !== 'autorizado') return current
      const earlier = earlierServerIngreso(current, resultados)
      return earlier ? { ...current, ingresoPrevio: earlier, ingresoAhora: null } : current
    })
  }, [])

  const { lista, loading, online, pendientes, error, verificar } = usePuertaLista(evento, onServerIngresos)

  const selectEvento = useCallback((e: EventoPuerta | null) => {
    setEvento(e)
    writeJson(LS_EVENTO, e)
    setChoosing(false)
    setMode('home')
    setVerdict(null)
  }, [])

  // Restore the last event right away (works offline), then refresh the list of events.
  useEffect(() => {
    const saved = readJson<EventoPuerta>(LS_EVENTO)
    if (saved) setEvento(saved)
    let cancelled = false
    getEventosPuerta()
      .then((list) => {
        if (cancelled) return
        const items = Array.isArray(list) ? list : []
        setEventos(items)
        setEventosOffline(false)
        writeJson(LS_EVENTOS, items)
        const match = saved ? items.find((e) => e.id === saved.id) : undefined
        if (match) selectEvento(match)
        else if (items.length === 1) selectEvento(items[0])
        else if (saved) selectEvento(null) // The saved event is over.
      })
      .catch(() => {
        if (cancelled) return
        setEventos(readJson<EventoPuerta[]>(LS_EVENTOS) ?? [])
        setEventosOffline(true)
      })
    return () => {
      cancelled = true
    }
  }, [selectEvento])

  const check = useCallback(
    async (dni: string | null) => {
      setMode('result')
      if (!dni) {
        setVerdict({ kind: 'qr_invalido' })
        vibrate(false)
        return
      }
      setChecking(true)
      try {
        const v = await verificar(dni)
        setVerdict(v)
        vibrate(v.kind === 'autorizado')
      } finally {
        setChecking(false)
      }
    },
    [verificar],
  )

  const onDetect = useCallback(
    (raw: string) => {
      if (!evento) return
      const parsed = parseQr(raw, evento.id)
      void check(parsed.ok ? parsed.dni : null)
    },
    [evento, check],
  )

  const onCameraError = useCallback((message: string) => {
    setMode('home')
    setNotice(message)
    setManualOpen(true)
  }, [])

  const openScanner = () => {
    setNotice('')
    setVerdict(null)
    setMode('scan')
  }

  const openManual = () => {
    setMode('home')
    setVerdict(null)
    setNotice('')
    setManualOpen(true)
  }

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault()
    const dni = normalizeDni(manualDni)
    if (!dni) {
      setNotice('Revisá el DNI')
      return
    }
    setNotice('')
    setManualDni('')
    void check(dni)
  }

  // ── Event selection ──────────────────────────────────────────────────
  if (!evento || choosing) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <h1 className="text-2xl font-bold">Elegí el evento</h1>
        {eventosOffline && <OfflineBanner text="Sin internet — mostrando los eventos guardados" />}
        {eventos === null ? (
          <Spinner />
        ) : eventos.length === 0 ? (
          <p className="rounded-2xl bg-slate-100 p-6 text-center text-base text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            No hay eventos en curso
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {eventos.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => selectEvento(e)}
                  className={`flex min-h-[72px] w-full items-center gap-4 rounded-2xl border-2 bg-white p-4 text-left active:scale-[0.98] dark:bg-slate-800 ${evento?.id === e.id ? 'border-primary' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  <span className="material-symbols-outlined text-3xl text-primary">celebration</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-bold">{e.titulo}</span>
                    <span className="block text-sm text-slate-500 dark:text-slate-400">{formatFecha(e)}</span>
                  </span>
                  <span className="material-symbols-outlined text-slate-400">chevron_right</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {choosing && evento && (
          <button
            type="button"
            onClick={() => setChoosing(false)}
            className="h-12 rounded-2xl text-base font-semibold text-slate-600 dark:text-slate-300"
          >
            Cancelar
          </button>
        )}
      </div>
    )
  }

  // ── Scanner home ─────────────────────────────────────────────────────
  const total = lista?.invitados.length ?? 0
  const sinLista = !lista && !loading

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8rem)] w-full max-w-md flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{lista?.evento.titulo ?? evento.titulo}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{formatFecha(evento)}</p>
        </div>
        <button
          type="button"
          onClick={() => setChoosing(true)}
          className="flex h-11 shrink-0 items-center gap-1 rounded-xl bg-slate-100 px-3 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <span className="material-symbols-outlined text-xl">swap_horiz</span>
          Cambiar
        </button>
      </div>

      {!online && <OfflineBanner text="Sin internet — verificando con la lista guardada" />}

      <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <span className="material-symbols-outlined text-lg">{loading && !lista ? 'sync' : 'groups'}</span>
        {lista ? (
          <span>
            Lista: {total} {total === 1 ? 'invitado' : 'invitados'} · actualizada {formatHora(lista.sincronizada_at)}
          </span>
        ) : loading ? (
          <span>Descargando lista…</span>
        ) : (
          <span>Sin lista guardada. Conectate a internet.</span>
        )}
      </div>
      {pendientes > 0 && (
        <p className="-mt-2 text-xs text-slate-500 dark:text-slate-400">
          {pendientes} {pendientes === 1 ? 'ingreso' : 'ingresos'} sin subir
        </p>
      )}
      {error && online && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <button
        type="button"
        onClick={openScanner}
        disabled={sinLista}
        className="flex min-h-[14rem] flex-1 flex-col items-center justify-center gap-3 rounded-[2rem] bg-primary text-white shadow-xl active:scale-[0.98] disabled:opacity-40"
      >
        <span className="material-symbols-outlined text-[96px] leading-none">qr_code_scanner</span>
        <span className="text-4xl font-black">Escanear</span>
      </button>

      {notice && (
        <p className="flex items-center gap-2 rounded-2xl bg-amber-100 p-3 text-base font-medium text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
          <span className="material-symbols-outlined text-xl">info</span>
          {notice}
        </p>
      )}

      {manualOpen ? (
        <form onSubmit={submitManual} className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            value={manualDni}
            onChange={(e) => {
              setManualDni(e.target.value)
              setNotice('')
            }}
            placeholder="DNI"
            aria-label="DNI"
            className="h-16 min-w-0 flex-1 rounded-2xl border-2 border-slate-300 bg-white px-4 text-2xl font-semibold tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            disabled={sinLista || !manualDni.trim()}
            className="h-16 shrink-0 rounded-2xl bg-slate-900 px-5 text-lg font-bold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
          >
            Verificar
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={openManual}
          disabled={sinLista}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 text-lg font-bold text-slate-700 disabled:opacity-40 dark:border-slate-600 dark:text-slate-200"
        >
          <span className="material-symbols-outlined text-2xl">keyboard</span>
          Ingresar DNI
        </button>
      )}

      {mode === 'scan' && (
        <QrScanner
          onDetect={onDetect}
          onClose={() => setMode('home')}
          onManual={openManual}
          onError={onCameraError}
        />
      )}

      {mode === 'result' && checking && (
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950 text-white">
          <span className="size-14 animate-spin rounded-full border-4 border-white border-t-transparent" />
          <p className="text-xl font-semibold">Verificando…</p>
        </div>
      )}

      {mode === 'result' && !checking && verdict && (
        <ResultadoPuerta
          verdict={verdict}
          onScanAgain={openScanner}
          onDone={() => {
            setMode('home')
            setVerdict(null)
          }}
        />
      )}
    </div>
  )
}

function OfflineBanner({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 rounded-2xl bg-amber-100 p-3 text-sm font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
      <span className="material-symbols-outlined text-xl">wifi_off</span>
      {text}
    </p>
  )
}

function Spinner() {
  return (
    <div className="flex justify-center py-10">
      <span className="size-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}
