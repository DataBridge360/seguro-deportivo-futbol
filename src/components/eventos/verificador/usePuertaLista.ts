'use client'

// Offline-first guest list for one event (S18, S28, D5, D9).
// - Loads the saved list from IndexedDB, then downloads the full list.
// - While online, syncs incrementally every SYNC_MS with `desde = servidor_at`.
// - Unknown or not-authorized DNIs trigger an immediate refresh (walk-ins, S18).
// - First entries are recorded locally and uploaded through a persisted queue.
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  enviarIngresos,
  getListaPuerta,
  type EventoPuerta,
  type IngresoResultado,
} from '@/lib/eventosApi'
import {
  applyIngresoResultados,
  enqueue,
  evaluate,
  findInvitado,
  mergeInvitados,
  registerIngreso,
  removeSent,
  type IngresoPendiente,
  type ListaLocal,
  type Verdict,
} from './logic'
import { loadCola, loadLista, saveCola, saveLista } from './storage'

const SYNC_MS = 15_000
/** Max wait for the on-scan refresh so the door never stalls on a bad signal. */
const REFRESH_TIMEOUT_MS = 4_000

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false
// fetch() rejects with TypeError on network failures; HTTP errors come as Error.
const isNetworkError = (err: unknown) => err instanceof TypeError
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface PuertaLista {
  lista: ListaLocal | null
  loading: boolean
  online: boolean
  pendientes: number
  error: string
  verificar: (dni: string) => Promise<Verdict>
}

export function usePuertaLista(
  evento: EventoPuerta | null,
  onServerIngresos?: (resultados: IngresoResultado[]) => void,
): PuertaLista {
  const eventoId = evento?.id ?? null
  const [lista, setLista] = useState<ListaLocal | null>(null)
  const [loading, setLoading] = useState(false)
  const [online, setOnline] = useState(true)
  const [pendientes, setPendientes] = useState(0)
  const [error, setError] = useState('')

  const eventoIdRef = useRef<string | null>(eventoId)
  const eventoRef = useRef<EventoPuerta | null>(evento)
  const listaRef = useRef<ListaLocal | null>(null)
  const colaRef = useRef<IngresoPendiente[]>([])
  const syncRef = useRef<Promise<void> | null>(null)
  const flushRef = useRef<Promise<void> | null>(null)
  const onServerIngresosRef = useRef(onServerIngresos)

  useEffect(() => {
    onServerIngresosRef.current = onServerIngresos
  }, [onServerIngresos])

  useEffect(() => {
    eventoRef.current = evento
  }, [evento])

  const commitLista = useCallback((next: ListaLocal) => {
    listaRef.current = next
    setLista(next)
    void saveLista(next)
  }, [])

  const commitCola = useCallback((id: string, items: IngresoPendiente[]) => {
    colaRef.current = items
    setPendientes(items.length)
    void saveCola({ eventoId: id, items })
  }, [])

  const sync = useCallback(
    (full = false): Promise<void> => {
      const id = eventoIdRef.current
      if (!id) return Promise.resolve()
      if (syncRef.current) return syncRef.current
      if (isOffline()) {
        setOnline(false)
        return Promise.resolve()
      }
      let run: Promise<void> | null = null
      run = (async () => {
        try {
          const current = listaRef.current
          const desde = full || !current ? undefined : current.servidor_at
          const res = await getListaPuerta(id, desde)
          if (eventoIdRef.current !== id) return
          const base = listaRef.current
          const evt = res.evento ?? base?.evento ?? eventoRef.current
          if (!evt) return
          commitLista({
            eventoId: id,
            evento: evt,
            servidor_at: res.servidor_at,
            sincronizada_at: new Date().toISOString(),
            invitados: mergeInvitados(base?.invitados ?? [], res.inscripciones ?? [], res.completa || !base, res.ids),
          })
          setOnline(true)
          setError('')
        } catch (err) {
          if (eventoIdRef.current !== id) return
          if (isNetworkError(err)) setOnline(false)
          else setError(err instanceof Error ? err.message : 'No se pudo actualizar la lista')
        } finally {
          if (syncRef.current === run) syncRef.current = null
        }
      })()
      syncRef.current = run
      return run
    },
    [commitLista],
  )

  const flush = useCallback((): Promise<void> => {
    const id = eventoIdRef.current
    if (!id || colaRef.current.length === 0) return Promise.resolve()
    if (flushRef.current) return flushRef.current
    if (isOffline()) {
      setOnline(false)
      return Promise.resolve()
    }
    const batch = colaRef.current.slice()
    let sentOk = false
    let run: Promise<void> | null = null
    run = (async () => {
      try {
        const resultados = await enviarIngresos(id, batch)
        if (eventoIdRef.current !== id) return
        sentOk = true
        commitCola(id, removeSent(colaRef.current, batch))
        const current = listaRef.current
        if (current && Array.isArray(resultados)) {
          commitLista({ ...current, invitados: applyIngresoResultados(current.invitados, resultados) })
        }
        setOnline(true)
        if (Array.isArray(resultados)) onServerIngresosRef.current?.(resultados)
      } catch (err) {
        if (eventoIdRef.current === id && isNetworkError(err)) setOnline(false)
        // Queue stays in IndexedDB; next tick or "online" event retries.
      } finally {
        if (flushRef.current === run) flushRef.current = null
      }
    })()
    flushRef.current = run
    // Anything scanned while this batch was in flight goes right after it.
    return run.then(() => {
      if (sentOk && eventoIdRef.current === id && colaRef.current.length > 0) return flush()
    })
  }, [commitCola, commitLista])

  useEffect(() => {
    eventoIdRef.current = eventoId
    listaRef.current = null
    colaRef.current = []
    syncRef.current = null
    flushRef.current = null
    setLista(null)
    setPendientes(0)
    setError('')
    if (!eventoId) return

    let cancelled = false
    setLoading(true)
    void (async () => {
      const [savedLista, savedCola] = await Promise.all([loadLista(eventoId), loadCola(eventoId)])
      if (cancelled) return
      if (savedLista) {
        listaRef.current = savedLista
        setLista(savedLista)
      }
      if (savedCola?.items?.length) {
        colaRef.current = savedCola.items
        setPendientes(savedCola.items.length)
      }
      // Full download on selection; local entries survive the merge.
      await sync(true)
      if (cancelled) return
      setLoading(false)
      void flush()
    })()

    const tick = () => {
      void sync().then(() => flush())
    }
    const timer = setInterval(tick, SYNC_MS)
    const onOnline = () => {
      setOnline(true)
      tick()
    }
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    if (isOffline()) setOnline(false)

    return () => {
      cancelled = true
      clearInterval(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [eventoId, sync, flush])

  const verificar = useCallback(
    async (dni: string): Promise<Verdict> => {
      const id = eventoIdRef.current
      let invitado = findInvitado(listaRef.current?.invitados ?? [], dni)
      let verdict = evaluate(invitado, dni)

      // Unknown or not yet authorized: ask the server first (walk-ins, payments confirmed at the door).
      if (verdict.kind !== 'autorizado' && !isOffline()) {
        // Wait for any in-flight sync, then run a fresh one with the newest cursor.
        if (syncRef.current) await Promise.race([syncRef.current, delay(REFRESH_TIMEOUT_MS)])
        await Promise.race([sync(), delay(REFRESH_TIMEOUT_MS)])
        invitado = findInvitado(listaRef.current?.invitados ?? [], dni)
        verdict = evaluate(invitado, dni)
      }

      if (verdict.kind === 'autorizado' && !verdict.ingresoPrevio && id && listaRef.current) {
        const at = new Date().toISOString()
        commitLista({ ...listaRef.current, invitados: registerIngreso(listaRef.current.invitados, dni, at) })
        commitCola(id, enqueue(colaRef.current, { dni, escaneado_at: at }))
        void flush()
        return { ...verdict, ingresoAhora: at }
      }
      return verdict
    },
    [sync, flush, commitLista, commitCola],
  )

  return { lista, loading, online, pendientes, error, verificar }
}
