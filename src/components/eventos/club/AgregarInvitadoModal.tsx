'use client'

import { useState, type FormEvent } from 'react'
import { ErrorNote, Modal, Spinner, errMsg, inputCls, labelCls, primaryBtnCls, secondaryBtnCls } from '@/components/club/puntos/ui'
import {
  agregarInvitado,
  buscarPersona,
  type BuscarPersonaResult,
  type Evento,
  type InscripcionStaff,
  type MedioPago,
} from '@/lib/eventosApi'
import { MEDIOS, formatMonto } from './shared'

interface AgregarInvitadoModalProps {
  evento: Evento
  /** Every inscription of the event, to pick the jugador this person comes with. */
  inscripciones: InscripcionStaff[]
  onAdded: (insc: InscripcionStaff) => void
  onClose: () => void
}

const fieldErrorCls = 'mt-1 text-sm text-red-600 dark:text-red-400'
const DNI_RE = /^\d{6,10}$/

/** Cash, transfer, or "paga después": listed now with the payment pending. */
type FormaPago = MedioPago | 'despues'

function Choice({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon?: string; label: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 text-base font-bold transition-colors ${
        active ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 text-slate-600 dark:border-slate-600 dark:text-slate-300'
      }`}
    >
      {icon && (
        <span className="material-symbols-outlined text-xl" aria-hidden>
          {icon}
        </span>
      )}
      {label}
    </button>
  )
}

function FormaPagoFieldset({ value, onChange, error }: { value: FormaPago | null; onChange: (v: FormaPago) => void; error: string }) {
  return (
    <fieldset>
      <legend className={labelCls}>¿Cómo paga?</legend>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="¿Cómo paga?">
        {MEDIOS.map(m => (
          <Choice key={m.id} active={value === m.id} onClick={() => onChange(m.id)} icon={m.icon} label={m.label} />
        ))}
        <div className="col-span-2 grid">
          <Choice active={value === 'despues'} onClick={() => onChange('despues')} icon="schedule" label="Paga después" />
        </div>
      </div>
      {error && <p className={fieldErrorCls}>{error}</p>}
    </fieldset>
  )
}

function PagaDespuesNota() {
  return (
    <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-200">
      Queda anotada con <span className="font-bold">Falta pagar</span> y sin QR. Cuando pague, tocá <span className="font-bold">Marcar pagado</span> en la lista.
    </p>
  )
}

/**
 * The club adds someone by DNI (S18, S41-S43): registered or not, optionally as a
 * jugador's companion, paying cash or transfer. A jugador of the club is detected by
 * the system (S7) and enters free with no money involved (S46). The ticket is ready at once and skips the max and the
 * pause (S42, S44). With "Paga después" the person is listed as pendiente_pago, with no QR,
 * and the club marks it paid later from the list.
 */
export default function AgregarInvitadoModal({ evento, inscripciones, onAdded, onClose }: AgregarInvitadoModalProps) {
  const [dni, setDni] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [persona, setPersona] = useState<BuscarPersonaResult | null>(null)
  const [nombre, setNombre] = useState('')
  const [esAcompanante, setEsAcompanante] = useState(false)
  const [anfitrion, setAnfitrion] = useState('')
  const [filtroJugador, setFiltroJugador] = useState('')
  const [medio, setMedio] = useState<FormaPago | null>(null)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const dniError = DNI_RE.test(dni) ? '' : 'DNI de 6 a 10 números'
  const puedeAgregar = !!persona && !persona.ya_inscripto
  // The system detects a jugador of the club (S7); a free jugador never sees money (S46).
  const esJugador = !!persona?.registrado && persona.es_jugador
  const jugadorGratis = esJugador && Number(evento.precio_jugador) === 0
  const pagaDespues = !jugadorGratis && medio === 'despues'

  // Only jugadores without a companion yet can bring this person (D3).
  const jugadores = inscripciones.filter(
    i => i.tipo === 'jugador' && i.estado !== 'rechazado' && !i.acompanante_id && i.dni !== dni
  )
  const q = filtroJugador.trim().toLowerCase()
  const visibles = q ? jugadores.filter(i => i.nombre.toLowerCase().includes(q) || i.dni.includes(q)) : jugadores
  const elegido = jugadores.find(i => i.id === anfitrion)

  // Best effort: the backend decides the final price (D11).
  // D11: the general price applies only to 'todos' events; otherwise a non-player pays the companion price.
  const precioGeneral = evento.audiencia === 'todos' ? evento.precio_general : evento.precio_acompanante
  const precioTexto = esAcompanante
    ? `Entrada de acompañante: ${formatMonto(evento.precio_acompanante)}`
    : esJugador
      ? `Entrada de jugador: ${formatMonto(evento.precio_jugador)}`
      : `Entrada: ${formatMonto(precioGeneral)}`

  const errors = {
    nombre: persona && !persona.registrado && !nombre.trim() ? 'Poné nombre y apellido' : '',
    anfitrion: !esJugador && esAcompanante && !anfitrion ? 'Elegí el jugador' : '',
    medio: !jugadorGratis && !medio ? 'Elegí cómo paga' : '',
  }

  const resetResult = () => {
    setPersona(null)
    setError('')
    setTried(false)
  }

  const handleBuscar = async (e: FormEvent) => {
    e.preventDefault()
    if (buscando) return
    if (dniError) {
      setTried(true)
      return
    }
    setBuscando(true)
    resetResult()
    try {
      setPersona(await buscarPersona(evento.id, dni))
    } catch (err) {
      setError(errMsg(err, 'No se pudo buscar'))
    } finally {
      setBuscando(false)
    }
  }

  const handleSubmit = async () => {
    if (!persona || persona.ya_inscripto || saving) return
    if (errors.nombre || errors.anfitrion || errors.medio) {
      setTried(true)
      return
    }
    setSaving(true)
    setError('')
    try {
      const nueva = await agregarInvitado(evento.id, {
        dni: persona.dni || dni,
        ...(!jugadorGratis && medio && (medio === 'despues' ? { paga_despues: true } : { medio })),
        ...(!persona.registrado && { nombre: nombre.trim() }),
        ...(!esJugador && esAcompanante && anfitrion && { invitado_por: anfitrion }),
      })
      onAdded(nueva)
    } catch (err) {
      setError(errMsg(err, 'No se pudo agregar'))
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Agregar persona"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className={secondaryBtnCls}>
            Cancelar
          </button>
          <button type="button" onClick={handleSubmit} disabled={saving || !puedeAgregar} className={primaryBtnCls}>
            {saving ? <Spinner /> : <span className="material-symbols-outlined">person_add</span>}
            Agregar
          </button>
        </>
      }
    >
      {/* Step 1: DNI */}
      <form onSubmit={handleBuscar}>
        <label className={labelCls} htmlFor="invitado-dni">
          DNI
        </label>
        <div className="flex gap-2">
          <input
            id="invitado-dni"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            value={dni}
            onChange={e => {
              setDni(e.target.value.replace(/\D/g, '').slice(0, 10))
              resetResult()
            }}
            placeholder="Sin puntos"
            className={`${inputCls} min-w-0 flex-1`}
          />
          <button type="submit" disabled={buscando || !dni} className={`${primaryBtnCls} shrink-0`}>
            {buscando ? <Spinner /> : <span className="material-symbols-outlined">search</span>}
            Buscar
          </button>
        </div>
        {tried && !persona && dniError && <p className={fieldErrorCls}>{dniError}</p>}
      </form>

      {/* Step 2: who it is */}
      {persona?.ya_inscripto && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/30 dark:bg-red-500/10">
          <span className="material-symbols-outlined text-xl text-red-500" aria-hidden>
            block
          </span>
          <p className="text-sm font-semibold text-red-700 dark:text-red-300">
            {persona.registrado && `${persona.nombre} ${persona.apellido}: `}Ya tiene entrada para este evento
          </p>
        </div>
      )}

      {persona && !persona.ya_inscripto && persona.registrado && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-lg font-bold text-white">
            {persona.nombre.trim().charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="break-words text-base font-bold text-slate-900 dark:text-white">
              {persona.nombre} {persona.apellido}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">DNI {persona.dni}</p>
          </div>
        </div>
      )}

      {persona && !persona.ya_inscripto && !persona.registrado && (
        <>
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
            <span className="material-symbols-outlined text-xl text-amber-500" aria-hidden>
              person_off
            </span>
            <div className="text-sm text-amber-900 dark:text-amber-100">
              <p className="font-bold">No está en la aplicación</p>
              <p>Igual lo podés agregar.</p>
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="invitado-nombre">
              Nombre y apellido
            </label>
            <input
              id="invitado-nombre"
              value={nombre}
              onChange={e => setNombre(e.target.value)}
              maxLength={150}
              autoComplete="off"
              className={inputCls}
            />
            {tried && errors.nombre && <p className={fieldErrorCls}>{errors.nombre}</p>}
          </div>
        </>
      )}

      {/* Step 3: jugador detected by the system (S7, S46), else companion, payment and price */}
      {puedeAgregar && esJugador && (
        <div className="space-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-100">
          <p className="flex items-center gap-1.5 font-bold">
            <span className="material-symbols-outlined text-xl" aria-hidden>
              sports_soccer
            </span>
            {jugadorGratis ? 'Es jugador del club: entra sin cargo.' : 'Es jugador del club.'}
          </p>
          {jugadorGratis && <p>Queda confirmado y con QR. Ya ve su invitación en la app.</p>}
          <p className="text-xs text-emerald-800/80 dark:text-emerald-200/80">
            Podés agregar aunque se haya llegado al máximo o las inscripciones estén pausadas.
          </p>
        </div>
      )}

      {puedeAgregar && esJugador && !jugadorGratis && (
        <>
          <FormaPagoFieldset value={medio} onChange={setMedio} error={tried ? errors.medio : ''} />
          <p className="rounded-xl bg-slate-50 p-3 text-sm font-bold text-slate-700 dark:bg-slate-900/40 dark:text-slate-200">{precioTexto}</p>
          {pagaDespues && <PagaDespuesNota />}
        </>
      )}

      {puedeAgregar && !esJugador && (
        <>
          <fieldset>
            <legend className={labelCls}>¿Es acompañante de un jugador?</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="¿Es acompañante de un jugador?">
              <Choice active={!esAcompanante} onClick={() => setEsAcompanante(false)} label="No" />
              <Choice active={esAcompanante} onClick={() => setEsAcompanante(true)} label="Sí" />
            </div>
          </fieldset>

          {esAcompanante && (
            <div className="space-y-2">
              {elegido ? (
                <div className="flex items-center gap-2 rounded-xl border-2 border-primary bg-primary/10 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-base font-bold text-slate-900 dark:text-white">{elegido.nombre}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">DNI {elegido.dni}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAnfitrion('')}
                    className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary/10"
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="search"
                    value={filtroJugador}
                    onChange={e => setFiltroJugador(e.target.value)}
                    placeholder="Buscar jugador por nombre o DNI"
                    aria-label="Buscar jugador por nombre o DNI"
                    className={inputCls}
                  />
                  {jugadores.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">No hay jugadores anotados sin acompañante.</p>
                  ) : visibles.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">No encontramos a ese jugador.</p>
                  ) : (
                    <ul className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-1 dark:border-slate-700">
                      {visibles.map(i => (
                        <li key={i.id}>
                          <button
                            type="button"
                            onClick={() => setAnfitrion(i.id)}
                            className="flex min-h-12 w-full flex-col items-start justify-center rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            <span className="text-base font-semibold text-slate-900 dark:text-white">{i.nombre}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">DNI {i.dni}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              {tried && errors.anfitrion && <p className={fieldErrorCls}>{errors.anfitrion}</p>}
            </div>
          )}

          <FormaPagoFieldset value={medio} onChange={setMedio} error={tried ? errors.medio : ''} />

          <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-900/40 dark:text-slate-200">
            <p className="font-bold">{precioTexto}</p>
            {!pagaDespues && <p>Queda pagada y con QR: seguridad ya la puede escanear.</p>}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Podés agregar aunque se haya llegado al máximo o las inscripciones estén pausadas.
            </p>
          </div>
          {pagaDespues && <PagaDespuesNota />}
        </>
      )}

      <ErrorNote message={error} />
    </Modal>
  )
}
