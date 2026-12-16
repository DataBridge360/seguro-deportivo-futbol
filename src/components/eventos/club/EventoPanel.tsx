'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import PageTabs, { type PageTab } from '@/components/ui/PageTabs'
import SafeImage from '@/components/ui/SafeImage'
import InvitacionCard, { crearPdfInvitaciones, formatFechaEvento, formatHoraEvento } from '@/components/eventos/InvitacionCard'
import {
  ConfirmModal,
  EmptyState,
  ErrorNote,
  ListSkeleton,
  Modal,
  Spinner,
  compactPrimaryBtnCls,
  compactSecondaryBtnCls,
  errMsg,
  formatDateTime,
  iconDangerBtnCls,
  inputCls,
  primaryBtnCls,
  secondaryBtnCls,
} from '@/components/club/puntos/ui'
import {
  confirmarInscripcion,
  eliminarEvento,
  eliminarInscripcion,
  finalizarEvento,
  getEventoClub,
  getInscripcionesEvento,
  marcarNoPagado,
  pausarInscripciones,
  reabrirInscripciones,
  rechazarInscripcion,
  type Evento,
  type InscripcionStaff,
  type InscripcionesFiltro,
  type MedioPago,
} from '@/lib/eventosApi'
import AgregarInvitadoModal from './AgregarInvitadoModal'
import {
  EVENTOS_BASE,
  MEDIOS,
  estadoBadge,
  formatHoraIso,
  formatMonto,
  formatPesos,
  invitacionFileName,
  invitacionesFileName,
  origenPago,
  tipoLabel,
  waitForImages,
} from './shared'

type Filtro = Extract<InscripcionesFiltro, 'todos' | 'jugadores' | 'acompanantes' | 'generales' | 'pagados' | 'no_pagados' | 'por_revisar'>

const SEARCH_DEBOUNCE_MS = 300

function Counter({
  label,
  value,
  tone = 'default',
  onClick,
}: {
  label: string
  value: ReactNode
  tone?: 'default' | 'good' | 'warn'
  onClick?: () => void
}) {
  const toneCls =
    tone === 'good'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'warn'
        ? 'text-red-600 dark:text-red-400'
        : 'text-slate-900 dark:text-white'
  const content = (
    <>
      <span className={`text-2xl font-bold tabular-nums ${toneCls}`}>{value ?? '…'}</span>
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
    </>
  )
  const cls = 'flex min-h-[72px] flex-col items-start justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left dark:border-slate-700 dark:bg-slate-800'
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition-colors hover:border-primary/50`}>
      {content}
    </button>
  ) : (
    <div className={cls}>{content}</div>
  )
}

interface RowProps {
  insc: InscripcionStaff
  busy: boolean
  downloading: boolean
  onConfirmar: () => void
  onRechazar: () => void
  onMarcarPagado: () => void
  onNoPagado: () => void
  onEliminar: () => void
  onDescargar: () => void
}

/** Mark a ticket as paid without a reported transfer, e.g. cash at the club (S35). */
function MarcarPagadoModal({
  insc,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  insc: InscripcionStaff
  busy: boolean
  error: string
  onConfirm: (medio: MedioPago) => void
  onClose: () => void
}) {
  const [medio, setMedio] = useState<MedioPago>('efectivo')
  return (
    <Modal
      title="¿Marcar como pagado?"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryBtnCls}>
            Cancelar
          </button>
          <button type="button" onClick={() => onConfirm(medio)} disabled={busy} className={primaryBtnCls}>
            {busy && <Spinner />}
            Confirmar pago
          </button>
        </>
      }
    >
      <p className="text-base text-slate-700 dark:text-slate-200">
        {insc.nombre} · {formatPesos(insc.monto)}. Su entrada queda confirmada.
      </p>
      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-300">¿Cómo pagó?</legend>
        <div className="grid grid-cols-2 gap-2">
          {MEDIOS.map(m => (
            <label
              key={m.id}
              className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-3 text-base font-bold transition-colors ${
                medio === m.id
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-slate-200 text-slate-600 dark:border-slate-600 dark:text-slate-300'
              }`}
            >
              <input
                type="radio"
                name="medio-pago"
                value={m.id}
                checked={medio === m.id}
                onChange={() => setMedio(m.id)}
                className="sr-only"
              />
              <span className="material-symbols-outlined text-xl" aria-hidden>
                {m.icon}
              </span>
              {m.label}
            </label>
          ))}
        </div>
      </fieldset>
      <ErrorNote message={error} />
    </Modal>
  )
}

function InscripcionItem({
  insc,
  busy,
  downloading,
  onConfirmar,
  onRechazar,
  onMarcarPagado,
  onNoPagado,
  onEliminar,
  onDescargar,
}: RowProps) {
  const badge = estadoBadge[insc.estado]
  const origen = origenPago(insc)
  // Once someone entered, their ticket stays as it is.
  const pagado = insc.estado === 'habilitado' && insc.monto > 0
  const puedeNoPagado = pagado && !insc.ingresado_at
  // A recorded payment is never deleted: a paid ticket goes to "no pagado" first.
  const puedeEliminar = !insc.ingresado_at && !pagado && insc.estado !== 'pago_informado'
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="break-words text-base font-bold text-slate-900 dark:text-white">{insc.nombre}</p>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>{badge.label}</span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            DNI {insc.dni} · {tipoLabel[insc.tipo]}
            {/* A jugador's ticket never shows money (S46). */}
            {insc.tipo !== 'jugador' && ` · ${formatMonto(insc.monto)}`}
          </p>
          {insc.invitado_por_nombre && (
            <p className="text-sm text-slate-600 dark:text-slate-300">Acompañante de {insc.invitado_por_nombre}</p>
          )}
          {insc.acompanante_nombre && <p className="text-sm text-slate-600 dark:text-slate-300">Viene con {insc.acompanante_nombre}</p>}
          {insc.ingresado_at && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="material-symbols-outlined text-base" aria-hidden>
                how_to_reg
              </span>
              Ingresó {formatHoraIso(insc.ingresado_at)}
            </p>
          )}
          {origen && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
              <span className="material-symbols-outlined text-base" aria-hidden>
                paid
              </span>
              {origen}
            </p>
          )}
        </div>
        {insc.estado === 'habilitado' && insc.qr && (
          <button
            type="button"
            onClick={onDescargar}
            disabled={downloading}
            aria-label={`Descargar invitación de ${insc.nombre} (PDF)`}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-primary transition-colors hover:bg-primary/10 disabled:opacity-40"
          >
            <span className="material-symbols-outlined">download</span>
          </button>
        )}
      </div>

      {(insc.estado === 'pendiente_pago' || puedeNoPagado || puedeEliminar) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {insc.estado === 'pendiente_pago' && (
            <button type="button" onClick={onMarcarPagado} disabled={busy} className={`${compactSecondaryBtnCls} flex-1 sm:flex-none`}>
              <span className="material-symbols-outlined text-lg">price_check</span>
              Marcar pagado
            </button>
          )}
          {puedeNoPagado && (
            <button type="button" onClick={onNoPagado} disabled={busy} className={`${compactSecondaryBtnCls} flex-1 sm:flex-none`}>
              <span className="material-symbols-outlined text-lg">money_off</span>
              Marcar no pagado
            </button>
          )}
          {puedeEliminar && (
            <button
              type="button"
              onClick={onEliminar}
              disabled={busy}
              className={`${compactSecondaryBtnCls} flex-1 text-red-600 sm:flex-none dark:text-red-400`}
            >
              <span className="material-symbols-outlined text-lg">person_remove</span>
              Eliminar
            </button>
          )}
        </div>
      )}

      {insc.estado === 'pago_informado' && (
        <div className="mt-3 space-y-3 rounded-xl bg-amber-50 p-3 dark:bg-amber-500/10">
          <div className="text-sm text-amber-950 dark:text-amber-100">
            <p className="font-semibold">Avisó que transfirió</p>
            <p>
              A nombre de <span className="font-semibold">{insc.pago_titular || '—'}</span>
              {insc.pago_monto !== null && (
                <>
                  {' '}
                  · <span className="font-semibold">{formatPesos(insc.pago_monto)}</span>
                </>
              )}
            </p>
            {insc.pago_informado_at && <p className="text-xs">{formatDateTime(insc.pago_informado_at)}</p>}
            {insc.pago_monto !== null && insc.pago_monto < insc.monto && (
              <p className="mt-1 text-xs font-semibold text-red-700 dark:text-red-300">Ojo: la entrada vale {formatPesos(insc.monto)}</p>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onRechazar} disabled={busy} className={`${compactSecondaryBtnCls} flex-1 text-red-600 dark:text-red-400`}>
              Rechazar
            </button>
            <button type="button" onClick={onConfirmar} disabled={busy} className={`${compactPrimaryBtnCls} flex-1`}>
              {busy ? <Spinner /> : <span className="material-symbols-outlined text-lg">check</span>}
              Confirmar pago
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

/** Event panel for the club (S13-S18, S32): counters, attendees, payments to review, guests and invitations. */
export default function EventoPanel({ id }: { id: string }) {
  const router = useRouter()
  const [evento, setEvento] = useState<Evento | null>(null)
  const [eventoError, setEventoError] = useState('')
  const [all, setAll] = useState<InscripcionStaff[] | null>(null)
  const [list, setList] = useState<InscripcionStaff[] | null>(null)
  const [listError, setListError] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [version, setVersion] = useState(0)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [rechazar, setRechazar] = useState<InscripcionStaff | null>(null)
  const [marcarPagado, setMarcarPagado] = useState<InscripcionStaff | null>(null)
  const [noPagado, setNoPagado] = useState<InscripcionStaff | null>(null)
  const [quitar, setQuitar] = useState<InscripcionStaff | null>(null)
  const [modal, setModal] = useState<'agregar' | 'finalizar' | 'eliminar' | 'pausar' | null>(null)
  const [reabriendo, setReabriendo] = useState(false)
  const [modalBusy, setModalBusy] = useState(false)
  const [modalError, setModalError] = useState('')
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [printing, setPrinting] = useState<{ insc: InscripcionStaff; nonce: number } | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const pending = useRef<{ resolve: (el: HTMLElement) => void; reject: (e: unknown) => void } | null>(null)

  const refresh = useCallback(() => setVersion(v => v + 1), [])

  // Debounced server search (accent-insensitive on the backend)
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    let cancelled = false
    Promise.all([getEventoClub(id), getInscripcionesEvento(id, 'todos')])
      .then(([e, rows]) => {
        if (cancelled) return
        setEvento(e)
        setAll(rows)
        setEventoError('')
      })
      .catch(e => {
        if (!cancelled) setEventoError(errMsg(e, 'No se pudo cargar el evento'))
      })
    return () => {
      cancelled = true
    }
  }, [id, version])

  useEffect(() => {
    let cancelled = false
    getInscripcionesEvento(id, filtro, term || undefined)
      .then(rows => {
        if (cancelled) return
        setList(rows)
        setListError('')
      })
      .catch(e => {
        if (!cancelled) setListError(errMsg(e, 'No se pudo cargar la lista'))
      })
    return () => {
      cancelled = true
    }
  }, [id, filtro, term, version])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(t)
  }, [notice])

  // Renders the requested invitation offscreen and hands the element back once its images loaded.
  // Runs once per request (nonce); a background refresh of the event must not re-trigger it.
  useEffect(() => {
    const el = cardRef.current
    const p = pending.current
    if (!printing || !el || !p) return
    ;(async () => {
      try {
        await waitForImages(el)
        p.resolve(el)
      } catch (e) {
        p.reject(e)
      }
    })()
  }, [printing])

  const renderCard = (insc: InscripcionStaff) =>
    new Promise<HTMLElement>((resolve, reject) => {
      pending.current = { resolve, reject }
      setPrinting({ insc, nonce: Date.now() })
    })

  // One PDF for the whole selection, one page per invitation (S34).
  const descargar = async (targets: InscripcionStaff[]) => {
    if (progress || targets.length === 0 || !evento) return
    setActionError('')
    setProgress({ done: 0, total: targets.length })
    try {
      const pdf = await crearPdfInvitaciones()
      for (let i = 0; i < targets.length; i++) {
        await pdf.agregar(await renderCard(targets[i]))
        setProgress({ done: i + 1, total: targets.length })
      }
      pdf.guardar(targets.length === 1 ? invitacionFileName(evento, targets[0]) : invitacionesFileName(evento))
      setNotice(targets.length === 1 ? 'Invitación descargada' : `${targets.length} invitaciones descargadas`)
    } catch {
      setActionError('No se pudo descargar la invitación. Probá de nuevo.')
    } finally {
      pending.current = null
      setPrinting(null)
      setProgress(null)
    }
  }

  const handleConfirmar = async (insc: InscripcionStaff) => {
    setBusyId(insc.id)
    setActionError('')
    try {
      await confirmarInscripcion(id, insc.id)
      setNotice(`Pago de ${insc.nombre} confirmado`)
      refresh()
    } catch (e) {
      setActionError(errMsg(e, 'No se pudo confirmar el pago'))
    } finally {
      setBusyId(null)
    }
  }

  const closeModal = () => {
    if (modalBusy) return
    setModal(null)
    setRechazar(null)
    setMarcarPagado(null)
    setNoPagado(null)
    setQuitar(null)
    setModalError('')
  }

  const runModal = async (action: () => Promise<void>, fallback: string) => {
    setModalBusy(true)
    setModalError('')
    try {
      await action()
    } catch (e) {
      setModalError(errMsg(e, fallback))
    } finally {
      setModalBusy(false)
    }
  }

  const handleRechazar = () =>
    runModal(async () => {
      if (!rechazar) return
      await rechazarInscripcion(id, rechazar.id)
      setNotice(`Pago de ${rechazar.nombre} rechazado`)
      setRechazar(null)
      refresh()
    }, 'No se pudo rechazar')

  const handleMarcarPagado = (medio: MedioPago) =>
    runModal(async () => {
      if (!marcarPagado) return
      await confirmarInscripcion(id, marcarPagado.id, medio)
      setNotice(`${marcarPagado.nombre}: pagó ${medio === 'efectivo' ? 'en efectivo' : 'por transferencia'}`)
      setMarcarPagado(null)
      refresh()
    }, 'No se pudo marcar como pagado')

  const handleNoPagado = () =>
    runModal(async () => {
      if (!noPagado) return
      await marcarNoPagado(id, noPagado.id)
      setNotice(`${noPagado.nombre} quedó con el pago pendiente`)
      setNoPagado(null)
      refresh()
    }, 'No se pudo marcar como no pagado')

  const handleQuitar = () =>
    runModal(async () => {
      if (!quitar) return
      await eliminarInscripcion(id, quitar.id)
      setNotice(`${quitar.nombre} ya no está en la lista`)
      setQuitar(null)
      refresh()
    }, 'No se pudo eliminar')

  const handleFinalizar = () =>
    runModal(async () => {
      const e = await finalizarEvento(id)
      setEvento(e)
      setModal(null)
      setNotice('Evento finalizado')
    }, 'No se pudo finalizar el evento')

  const handlePausar = () =>
    runModal(async () => {
      setEvento(await pausarInscripciones(id))
      setModal(null)
      setNotice('Inscripciones pausadas')
    }, 'No se pudieron pausar las inscripciones')

  const handleReabrir = async () => {
    setReabriendo(true)
    setActionError('')
    try {
      setEvento(await reabrirInscripciones(id))
      setNotice('Inscripciones abiertas otra vez')
    } catch (e) {
      setActionError(errMsg(e, 'No se pudieron reabrir las inscripciones'))
    } finally {
      setReabriendo(false)
    }
  }

  const handleEliminar = () =>
    runModal(async () => {
      await eliminarEvento(id)
      router.push(EVENTOS_BASE)
    }, 'No se pudo eliminar el evento')

  if (eventoError && !evento) {
    return (
      <div className="space-y-4">
        <ErrorNote message={eventoError} />
        <div className="flex gap-2">
          <Link href={EVENTOS_BASE} className={compactSecondaryBtnCls}>
            Volver a eventos
          </Link>
          <button type="button" onClick={refresh} className={compactPrimaryBtnCls}>
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  if (!evento) return <ListSkeleton rows={3} className="h-28" />

  const r = evento.resumen
  const finalizado = !!evento.finalizado_at
  const pausadas = !!evento.inscripciones_pausadas
  const ocupado = evento.cupo_ocupado ?? 0
  const habilitadas = (all ?? []).filter(i => i.estado === 'habilitado' && i.qr)
  const pagados = all ? all.filter(i => i.estado === 'habilitado' && i.monto > 0).length : null
  const showGenerales = evento.audiencia === 'todos' || r.generales > 0

  const tabs: PageTab<Filtro>[] = [
    { id: 'todos', label: 'Todos', icon: 'groups' },
    { id: 'jugadores', label: 'Jugadores', icon: 'sports_soccer' },
    { id: 'acompanantes', label: 'Acompañantes', icon: 'diversity_3' },
    ...(showGenerales ? [{ id: 'generales' as const, label: 'Generales', icon: 'person' }] : []),
    { id: 'pagados', label: 'Pagados', icon: 'paid' },
    { id: 'no_pagados', label: 'No pagados', icon: 'money_off' },
    { id: 'por_revisar', label: 'Por revisar', icon: 'payments', badge: r.pagos_informados, badgeLabel: 'por revisar' },
  ]

  const verFiltro = (f: Filtro) => {
    setFiltro(f)
    document.getElementById('evento-inscripciones')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-col sm:flex-row">
          <div className="aspect-video w-full shrink-0 bg-slate-100 sm:w-72 dark:bg-slate-700">
            <SafeImage src={evento.imagen_url} alt="" icon="celebration" iconClassName="text-5xl" className="h-full w-full object-cover" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words text-2xl font-bold text-slate-900 dark:text-white">{evento.titulo}</h1>
                {finalizado && (
                  <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                    Finalizado
                  </span>
                )}
                {pausadas && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">
                    <span className="material-symbols-outlined text-base" aria-hidden>
                      pause_circle
                    </span>
                    Inscripciones pausadas
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {formatFechaEvento(evento.fecha.slice(0, 10))}
                {evento.hora ? ` · ${formatHoraEvento(evento.hora)}` : ''}
              </p>
              {evento.ubicacion && <p className="text-sm text-slate-500 dark:text-slate-400">{evento.ubicacion}</p>}
              <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {evento.audiencia === 'todos' ? 'Para todo el mundo' : 'Solo jugadores'} · Jugador {formatMonto(evento.precio_jugador)} ·
                Acompañante {formatMonto(evento.precio_acompanante)}
                {evento.audiencia === 'todos' && ` · General ${formatMonto(evento.precio_general)}`}
              </p>
            </div>
            <div className="mt-auto flex flex-wrap gap-2">
              <Link href={`${EVENTOS_BASE}/${evento.id}/editar`} className={compactSecondaryBtnCls}>
                <span className="material-symbols-outlined text-lg">edit</span>
                Editar
              </Link>
              {!finalizado && (
                <button type="button" onClick={() => setModal('finalizar')} className={compactSecondaryBtnCls}>
                  <span className="material-symbols-outlined text-lg">event_available</span>
                  Finalizar evento
                </button>
              )}
              <button type="button" onClick={() => setModal('eliminar')} aria-label="Eliminar evento" className={iconDangerBtnCls}>
                <span className="material-symbols-outlined">delete</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {r.pagos_informados > 0 && filtro !== 'por_revisar' && (
        <button
          type="button"
          onClick={() => verFiltro('por_revisar')}
          className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-amber-400 px-4 py-3 text-left text-sm font-bold text-amber-950 transition-colors hover:bg-amber-300"
        >
          <span className="material-symbols-outlined" aria-hidden>
            notifications_active
          </span>
          <span className="flex-1">
            {r.pagos_informados} {r.pagos_informados === 1 ? 'pago por revisar' : 'pagos por revisar'}
          </span>
          <span className="material-symbols-outlined" aria-hidden>
            arrow_forward
          </span>
        </button>
      )}

      {/* Counters (S16) */}
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Counter
          label="Inscriptos"
          value={
            evento.cupo_maximo != null ? (
              `${ocupado} / ${evento.cupo_maximo}`
            ) : (
              <>
                {ocupado}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400"> · sin límite</span>
              </>
            )
          }
        />
        <Counter label="Confirmados" value={r.habilitados} tone="good" />
        <Counter label="Faltan confirmar o pagar" value={r.total - r.habilitados - r.rechazados} tone="warn" onClick={() => verFiltro('no_pagados')} />
        <Counter label="Jugadores" value={r.jugadores} onClick={() => verFiltro('jugadores')} />
        <Counter label="Acompañantes" value={r.acompanantes} onClick={() => verFiltro('acompanantes')} />
        {showGenerales && <Counter label="Generales" value={r.generales} onClick={() => verFiltro('generales')} />}
        <Counter label="Pagados" value={pagados} onClick={() => verFiltro('pagados')} />
        <Counter label="No pagados" value={r.pendientes_pago + r.pagos_informados} onClick={() => verFiltro('no_pagados')} />
        <Counter label="Ingresaron" value={r.ingresados} />
      </section>

      {/* Actions */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => setModal('agregar')}
          disabled={finalizado || !all}
          className={`${compactPrimaryBtnCls} sm:w-auto`}
        >
          <span className="material-symbols-outlined text-lg">person_add</span>
          Agregar persona
        </button>
        {pausadas ? (
          <button
            type="button"
            onClick={handleReabrir}
            disabled={finalizado || reabriendo}
            className={`${compactPrimaryBtnCls} sm:w-auto`}
          >
            {reabriendo ? <Spinner /> : <span className="material-symbols-outlined text-lg">play_circle</span>}
            Reabrir inscripciones
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setModal('pausar')}
            disabled={finalizado}
            className={`${compactSecondaryBtnCls} sm:w-auto`}
          >
            <span className="material-symbols-outlined text-lg">pause_circle</span>
            Pausar inscripciones
          </button>
        )}
        <button
          type="button"
          onClick={() => descargar(habilitadas)}
          disabled={!!progress || habilitadas.length === 0}
          className={`${compactSecondaryBtnCls} sm:w-auto`}
        >
          {progress ? <Spinner /> : <span className="material-symbols-outlined text-lg">download</span>}
          {progress ? `Descargando ${progress.done} de ${progress.total}…` : `Descargar todas (${habilitadas.length})`}
        </button>
      </div>

      <div aria-live="polite">
        {notice && (
          <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
            <span className="material-symbols-outlined" aria-hidden>
              check_circle
            </span>
            {notice}
          </p>
        )}
      </div>
      <ErrorNote message={actionError} />

      {/* Attendees */}
      <section id="evento-inscripciones" className="scroll-mt-20 space-y-4">
        <PageTabs tabs={tabs} value={filtro} onChange={setFiltro} label="Filtrar anotados" panelId="evento-inscripciones-panel">
          <div className="space-y-4 pt-4">
            <div className="relative">
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden>
                search
              </span>
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar por nombre o DNI"
                aria-label="Buscar por nombre o DNI"
                className={`${inputCls} pl-10`}
              />
            </div>

            {listError ? (
              <ErrorNote message={listError} />
            ) : list === null ? (
              <ListSkeleton rows={4} className="h-20" />
            ) : list.length === 0 ? (
              <EmptyState
                icon={term ? 'search_off' : 'group_off'}
                title={term ? 'No encontramos a nadie' : filtro === 'por_revisar' ? 'No hay pagos por revisar' : 'Nadie por acá todavía'}
                hint={term ? 'Probá con otro nombre o DNI.' : undefined}
              />
            ) : (
              <ul className="space-y-3">
                {list.map(insc => (
                  <InscripcionItem
                    key={insc.id}
                    insc={insc}
                    busy={busyId === insc.id}
                    downloading={!!progress}
                    onConfirmar={() => handleConfirmar(insc)}
                    onRechazar={() => setRechazar(insc)}
                    onMarcarPagado={() => setMarcarPagado(insc)}
                    onNoPagado={() => setNoPagado(insc)}
                    onEliminar={() => setQuitar(insc)}
                    onDescargar={() => descargar([insc])}
                  />
                ))}
              </ul>
            )}
          </div>
        </PageTabs>
      </section>

      {/* Offscreen invitation used only to export the PDFs (S17, S34) */}
      {printing && (
        <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
          <InvitacionCard
            ref={cardRef}
            titulo={evento.titulo}
            fecha={evento.fecha.slice(0, 10)}
            hora={evento.hora}
            ubicacion={evento.ubicacion}
            fondoUrl={evento.fondo_url}
            nombre={printing.insc.nombre}
            dni={printing.insc.dni}
            tipo={printing.insc.tipo}
            estado={printing.insc.estado}
            qr={printing.insc.qr}
            invitadoPor={printing.insc.invitado_por_nombre}
          />
        </div>
      )}

      {modal === 'agregar' && all && (
        <AgregarInvitadoModal
          evento={evento}
          inscripciones={all}
          onClose={closeModal}
          onAdded={insc => {
            setModal(null)
            // Show the full list so the new ticket is visible right away.
            setFiltro('todos')
            setSearch('')
            setNotice(
              insc.estado === 'pendiente_pago'
                ? `Listo: ${insc.nombre} agregado con el pago pendiente. Cuando pague, tocá Marcar pagado.`
                : `Listo: ${insc.nombre} agregado. Ya puede entrar.`
            )
            refresh()
          }}
        />
      )}

      {modal === 'finalizar' && (
        <ConfirmModal
          title="¿Finalizar el evento?"
          message="Deja de verse para los jugadores y seguridad ya no puede escanear entradas. Vos lo vas a seguir viendo acá."
          confirmLabel="Finalizar"
          busy={modalBusy}
          error={modalError}
          onConfirm={handleFinalizar}
          onClose={closeModal}
        />
      )}

      {modal === 'pausar' && (
        <ConfirmModal
          title="¿Pausar inscripciones?"
          message="Nadie más se puede anotar ni sumar acompañante. Vos podés seguir agregando personas y reabrir cuando quieras."
          confirmLabel="Pausar"
          busy={modalBusy}
          error={modalError}
          onConfirm={handlePausar}
          onClose={closeModal}
        />
      )}

      {modal === 'eliminar' && (
        <ConfirmModal
          title="¿Eliminar el evento?"
          message="Desaparece de la app para todos, también de esta lista. No se puede deshacer."
          confirmLabel="Eliminar"
          busy={modalBusy}
          error={modalError}
          onConfirm={handleEliminar}
          onClose={closeModal}
        />
      )}

      {marcarPagado && (
        <MarcarPagadoModal
          insc={marcarPagado}
          busy={modalBusy}
          error={modalError}
          onConfirm={handleMarcarPagado}
          onClose={closeModal}
        />
      )}

      {noPagado && (
        <ConfirmModal
          title="¿Marcar como no pagado?"
          message={`${noPagado.nombre} queda con Falta pagar y su QR deja de servir para entrar. Si no viene, después podés eliminarlo de la lista.`}
          confirmLabel="Marcar no pagado"
          busy={modalBusy}
          error={modalError}
          onConfirm={handleNoPagado}
          onClose={closeModal}
        />
      )}

      {quitar && (
        <ConfirmModal
          title="¿Eliminar de la lista?"
          message={`${quitar.nombre} sale de la lista del evento y ya no puede entrar. Si hace falta, lo podés volver a agregar.`}
          confirmLabel="Eliminar"
          busy={modalBusy}
          error={modalError}
          onConfirm={handleQuitar}
          onClose={closeModal}
        />
      )}

      {rechazar && (
        <ConfirmModal
          title="¿Rechazar el pago?"
          message={`La entrada de ${rechazar.nombre} queda anulada. Avisale para que se comunique con el club.`}
          confirmLabel="Rechazar"
          busy={modalBusy}
          error={modalError}
          onConfirm={handleRechazar}
          onClose={closeModal}
        />
      )}
    </div>
  )
}
