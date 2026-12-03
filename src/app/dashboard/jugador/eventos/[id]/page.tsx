'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import SafeImage from '@/components/ui/SafeImage'
import NotificationModal from '@/components/ui/NotificationModal'
import { getEventoJugador, inscribirmeEvento, type EventoJugador } from '@/lib/eventosApi'
import { formatFechaEvento, formatHoraEvento } from '@/components/eventos/InvitacionCard'
import EstadoBadge from '@/components/eventos/jugador/EstadoBadge'
import EntradaTicket from '@/components/eventos/jugador/EntradaTicket'
import DescargarEntrada from '@/components/eventos/jugador/DescargarEntrada'
import PagoPendiente from '@/components/eventos/jugador/PagoPendiente'
import SumarAcompanante from '@/components/eventos/jugador/SumarAcompanante'
import ConfirmarAsistenciaModal from '@/components/eventos/jugador/ConfirmarAsistenciaModal'
import { bloqueoInscripcion, formatPrecio, necesitaPago } from '@/components/eventos/jugador/utils'

function BackLink() {
  return (
    <Link
      href="/dashboard/jugador/eventos"
      className="inline-flex items-center gap-1 min-h-[44px] text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
    >
      <span className="material-symbols-outlined text-lg">arrow_back</span>
      Eventos
    </Link>
  )
}

export default function EventoJugadorDetallePage() {
  const params = useParams()
  const id = String(params.id)
  const [evento, setEvento] = useState<EventoJugador | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [inscribiendo, setInscribiendo] = useState(false)
  const [errorModal, setErrorModal] = useState('')

  const fetchEvento = useCallback(async () => {
    try {
      setEvento(await getEventoJugador(id))
      setLoadError('')
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'No se pudo cargar el evento')
    } finally {
      setLoading(false)
    }
  }, [id])

  // Refetch on focus so a payment confirmed by the club shows up when coming back.
  useEffect(() => {
    fetchEvento()
    window.addEventListener('focus', fetchEvento)
    return () => window.removeEventListener('focus', fetchEvento)
  }, [fetchEvento])

  const closeConfirm = useCallback(() => setConfirmOpen(false), [])
  const showError = useCallback((message: string) => setErrorModal(message), [])

  const handleInscribirme = async () => {
    setInscribiendo(true)
    try {
      setEvento(await inscribirmeEvento(id))
      setConfirmOpen(false)
    } catch (err) {
      setConfirmOpen(false)
      // e.g. 409 "Cupo completo." / "Las inscripciones están pausadas.": show it and refresh the state.
      setErrorModal(err instanceof Error ? err.message : 'No se pudo confirmar tu lugar')
      fetchEvento()
    } finally {
      setInscribiendo(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (loadError || !evento) {
    return (
      <div className="max-w-lg mx-auto space-y-3">
        <BackLink />
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 text-center">
          <span className="material-symbols-outlined text-4xl text-slate-400 mb-2">event_busy</span>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Evento no disponible</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{loadError || 'No se encontró el evento.'}</p>
          <button
            onClick={() => {
              setLoading(true)
              fetchEvento()
            }}
            className="mt-3 min-h-[44px] px-4 text-sm font-semibold text-primary hover:bg-primary/10 rounded-lg transition-colors"
          >
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  const mia = evento.mi_inscripcion
  const acompanante = evento.acompanante
  const soyAcompanante = mia?.tipo === 'acompanante'
  const miPrecio = mia ? Number(mia.monto) : evento.precio
  // Paused or full: no new sign-ups and no companions (S40, S44).
  const bloqueo = bloqueoInscripcion(evento)
  const puedeConfirmar = !mia ? evento.puede_inscribirse && !bloqueo : mia.estado === 'pendiente_confirmacion'
  const puedeDescargar = !!mia && mia.estado === 'habilitado' && !!mia.qr
  const puedeSumar = !!mia && !acompanante && evento.puede_agregar_acompanante && !bloqueo
  const acompananteBloqueado =
    !!bloqueo && !!mia && !soyAcompanante && !acompanante && mia.estado !== 'rechazado'

  return (
    <div className="max-w-lg mx-auto pb-8 space-y-4">
      <BackLink />

      {/* Event info */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm">
        <SafeImage
          src={evento.imagen_url}
          alt={evento.titulo}
          icon="celebration"
          iconClassName="text-5xl"
          className="w-full aspect-[16/9] object-cover"
        />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white leading-tight">{evento.titulo}</h1>
            {mia && <EstadoBadge estado={mia.estado} />}
          </div>
          <div className="mt-3 space-y-2 text-base text-slate-700 dark:text-slate-200">
            <p className="flex items-center gap-2">
              <span className="material-symbols-outlined text-xl text-primary">calendar_today</span>
              {formatFechaEvento(evento.fecha)}
            </p>
            {evento.hora && (
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-xl text-primary">schedule</span>
                {formatHoraEvento(evento.hora)}
              </p>
            )}
            {evento.ubicacion && (
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-xl text-primary">location_on</span>
                {evento.ubicacion}
              </p>
            )}
            <p className="flex items-center gap-2">
              <span className="material-symbols-outlined text-xl text-primary">confirmation_number</span>
              <span className={`font-bold ${miPrecio > 0 ? '' : 'text-green-600 dark:text-green-400'}`}>
                {formatPrecio(miPrecio)}
              </span>
            </p>
          </div>

          {/* Quick actions near the top, before the big ticket (S33) */}
          {mia && (puedeDescargar || puedeSumar || acompananteBloqueado) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {puedeDescargar && (
                <DescargarEntrada
                  evento={evento}
                  entrada={mia}
                  invitadoPor={soyAcompanante ? evento.invitado_por_nombre : null}
                  onError={showError}
                  className="flex-1 min-w-[150px]"
                />
              )}
              {puedeSumar && (
                <SumarAcompanante
                  eventoId={evento.id}
                  precioAcompanante={evento.precio_acompanante}
                  onUpdated={setEvento}
                  compact
                />
              )}
              {acompananteBloqueado && bloqueo && (
                <div className="flex-1 min-w-[150px] min-h-[52px] flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-700/60 px-3 text-sm font-semibold text-slate-500 dark:text-slate-300">
                  <span className="material-symbols-outlined text-xl">{bloqueo.icon}</span>
                  Acompañantes: {bloqueo.titulo.toLowerCase()}
                </div>
              )}
            </div>
          )}

          {evento.descripcion && (
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {evento.descripcion}
            </p>
          )}
        </div>
      </div>

      {/* Sign up (S20) */}
      {puedeConfirmar && (
        <button
          onClick={() => setConfirmOpen(true)}
          className="w-full min-h-[60px] flex items-center justify-center gap-2 rounded-2xl bg-primary text-white text-lg font-bold shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
        >
          <span className="material-symbols-outlined text-2xl">how_to_reg</span>
          Ingresar al evento
        </button>
      )}

      {!mia && bloqueo && (
        <div role="status" className="flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-4">
          <span className="material-symbols-outlined text-3xl text-slate-400">{bloqueo.icon}</span>
          <div className="min-w-0">
            <p className="text-base font-bold text-slate-800 dark:text-slate-100">{bloqueo.titulo}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{bloqueo.detalle}</p>
          </div>
        </div>
      )}

      {!mia && !bloqueo && !evento.puede_inscribirse && (
        <div className="rounded-2xl bg-slate-100 dark:bg-slate-800 p-4 text-center text-sm font-semibold text-slate-600 dark:text-slate-300">
          No podés anotarte a este evento.
        </div>
      )}

      {/* My ticket */}
      {mia && mia.estado !== 'pendiente_confirmacion' && (
        <section className="space-y-3">
          {soyAcompanante && evento.invitado_por_nombre && (
            <div className="flex items-center gap-2 rounded-2xl bg-primary/10 px-4 py-3 text-base font-semibold text-primary">
              <span className="material-symbols-outlined text-xl">favorite</span>
              Te invitó {evento.invitado_por_nombre}
            </div>
          )}

          {mia.estado === 'rechazado' ? (
            <div className="flex items-center gap-3 rounded-2xl border-2 border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 p-4">
              <span className="material-symbols-outlined text-3xl text-red-500">block</span>
              <p className="text-base font-bold text-red-700 dark:text-red-300">Entrada anulada. Consultá con el club.</p>
            </div>
          ) : (
            <>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Tu entrada</h2>
              {necesitaPago(mia.estado) && (
                <PagoPendiente
                  eventoId={evento.id}
                  entrada={mia}
                  datosPago={evento.datos_pago}
                  onUpdated={setEvento}
                  onError={showError}
                />
              )}
              <EntradaTicket
                evento={evento}
                entrada={mia}
                invitadoPor={soyAcompanante ? evento.invitado_por_nombre : null}
                onError={showError}
                descargable={false}
              />
            </>
          )}
        </section>
      )}

      {/* Companion (S21, S23) */}
      {mia && !soyAcompanante && acompanante && (
        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Tu acompañante</h2>
          {acompanante.estado === 'rechazado' ? (
            <div className="flex items-center gap-3 rounded-2xl border-2 border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 p-4">
              <span className="material-symbols-outlined text-3xl text-red-500">block</span>
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 dark:text-white truncate">{acompanante.nombre}</p>
                <p className="text-sm font-bold text-red-700 dark:text-red-300">Entrada anulada. Consultá con el club.</p>
              </div>
            </div>
          ) : (
            <>
              {necesitaPago(acompanante.estado) && (
                <PagoPendiente
                  eventoId={evento.id}
                  entrada={acompanante}
                  datosPago={evento.datos_pago}
                  titulo={acompanante.nombre}
                  onUpdated={setEvento}
                  onError={showError}
                />
              )}
              <EntradaTicket evento={evento} entrada={acompanante} invitadoPor={mia.nombre} onError={showError} />
            </>
          )}
        </section>
      )}

      <ConfirmarAsistenciaModal
        open={confirmOpen}
        loading={inscribiendo}
        onConfirm={handleInscribirme}
        onClose={closeConfirm}
      />

      <NotificationModal
        isOpen={!!errorModal}
        onClose={() => setErrorModal('')}
        title="Algo salió mal"
        message={errorModal}
        type="error"
      />
    </div>
  )
}
