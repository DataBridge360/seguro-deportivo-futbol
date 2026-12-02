'use client'

import { useState } from 'react'
import { ErrorNote, Modal, Spinner, errMsg, inputCls, labelCls, primaryBtnCls, secondaryBtnCls } from '@/components/club/puntos/ui'
import { agregarInvitado, type Evento, type InscripcionStaff } from '@/lib/eventosApi'
import { formatMonto, tipoLabel } from './shared'

interface AgregarInvitadoModalProps {
  evento: Evento
  /** Every inscription of the event, to pick who brings the guest. */
  inscripciones: InscripcionStaff[]
  onAdded: (insc: InscripcionStaff) => void
  onClose: () => void
}

/** Walk-in guest added by the club (S18): enabled right away so the door can scan it. */
export default function AgregarInvitadoModal({ evento, inscripciones, onAdded, onClose }: AgregarInvitadoModalProps) {
  const [dni, setDni] = useState('')
  const [nombre, setNombre] = useState('')
  const [invitadoPor, setInvitadoPor] = useState('')
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Only titulares without a companion can bring one.
  const anfitriones = inscripciones.filter(i => i.tipo !== 'acompanante' && !i.acompanante_id && i.estado !== 'rechazado')

  const dniError = !/^\d{6,10}$/.test(dni) ? 'DNI de 6 a 10 números' : ''
  const nombreError = !nombre.trim() ? 'Poné el nombre' : ''
  const monto = invitadoPor ? evento.precio_acompanante : evento.precio_general

  const handleSubmit = async () => {
    if (dniError || nombreError) {
      setTried(true)
      return
    }
    setSaving(true)
    setError('')
    try {
      const nueva = await agregarInvitado(evento.id, {
        dni,
        nombre: nombre.trim(),
        ...(invitadoPor && { invitado_por: invitadoPor }),
      })
      onAdded(nueva)
    } catch (e) {
      setError(errMsg(e, 'No se pudo agregar'))
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Agregar invitado"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className={secondaryBtnCls}>
            Cancelar
          </button>
          <button type="button" onClick={handleSubmit} disabled={saving} className={primaryBtnCls}>
            {saving ? <Spinner /> : <span className="material-symbols-outlined">person_add</span>}
            Agregar
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 dark:text-slate-300">Queda confirmado al instante: seguridad ya lo puede escanear.</p>
      <div>
        <label className={labelCls} htmlFor="invitado-dni">
          DNI
        </label>
        <input
          id="invitado-dni"
          inputMode="numeric"
          autoFocus
          value={dni}
          onChange={e => setDni(e.target.value.replace(/\D/g, '').slice(0, 10))}
          placeholder="Sin puntos"
          className={inputCls}
        />
        {tried && dniError && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{dniError}</p>}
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
          placeholder="Si tiene la app, se usa su nombre"
          className={inputCls}
        />
        {tried && nombreError && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{nombreError}</p>}
      </div>
      <div>
        <label className={labelCls} htmlFor="invitado-anfitrion">
          Acompañante de (opcional)
        </label>
        <select
          id="invitado-anfitrion"
          value={invitadoPor}
          onChange={e => setInvitadoPor(e.target.value)}
          className={inputCls}
        >
          <option value="">Nadie: va por su cuenta</option>
          {anfitriones.map(i => (
            <option key={i.id} value={i.id}>
              {i.nombre} · DNI {i.dni} · {tipoLabel[i.tipo]}
            </option>
          ))}
        </select>
      </div>
      <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-900/40 dark:text-slate-200">
        Entrada {invitadoPor ? 'de acompañante' : 'general'}: <span className="font-bold">{formatMonto(monto)}</span>
      </p>
      <ErrorNote message={error} />
    </Modal>
  )
}
