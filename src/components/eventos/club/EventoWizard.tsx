'use client'

import { ChangeEvent, useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import ImageCropper from '@/components/ui/ImageCropper'
import DatePicker from '@/components/ui/DatePicker'
import TimePicker from '@/components/ui/TimePicker'
import SafeImage from '@/components/ui/SafeImage'
import InvitacionCard, { INVITACION_ASPECT, INVITACION_FONDO_SIZE } from '@/components/eventos/InvitacionCard'
import { ConfirmModal, ErrorNote, Spinner, errMsg, inputCls, labelCls } from '@/components/club/puntos/ui'
import {
  CUPO_MAX,
  CUPO_MIN,
  createEvento,
  updateEvento,
  type Evento,
  type EventoAudiencia,
  type EventoFormData,
} from '@/lib/eventosApi'
import { EVENTOS_BASE, formatPesos } from './shared'

const IMAGEN_WIDTH = 1280
const IMAGEN_HEIGHT = 720
const IMAGEN_MAX_BYTES = 1.5 * 1024 * 1024
const FONDO_MAX_BYTES = 2 * 1024 * 1024
const PREVIEW_SCALE = 0.75

const STEPS = ['Datos', 'Imagen', 'Precios', 'Transferencia', 'Invitación'] as const

const primaryBtn =
  'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-bold text-white shadow-lg shadow-primary/30 transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none'
const secondaryBtn =
  'flex min-h-12 items-center justify-center gap-1 rounded-xl bg-slate-100 px-5 text-base font-semibold text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600'
const fieldErrorCls = 'mt-1 text-sm text-red-600 dark:text-red-400'

interface Draft {
  titulo: string
  descripcion: string
  fecha: string
  hora: string
  ubicacion: string
  audiencia: EventoAudiencia
  precioJugador: string
  precioAcompanante: string
  precioGeneral: string
  /** Max sign-ups; '' = no limit (S40). */
  cupo: string
  banco: string
  cbu: string
  alias: string
  titular: string
}

const EMPTY_DRAFT: Draft = {
  titulo: '',
  descripcion: '',
  fecha: '',
  hora: '',
  ubicacion: '',
  audiencia: 'jugadores',
  precioJugador: '0',
  precioAcompanante: '15000',
  precioGeneral: '',
  cupo: '',
  banco: '',
  cbu: '',
  alias: '',
  titular: '',
}

function draftFromEvento(e: Evento): Draft {
  return {
    titulo: e.titulo,
    descripcion: e.descripcion ?? '',
    fecha: e.fecha.slice(0, 10),
    hora: e.hora ? e.hora.slice(0, 5) : '',
    ubicacion: e.ubicacion ?? '',
    audiencia: e.audiencia,
    precioJugador: String(Math.round(Number(e.precio_jugador) || 0)),
    precioAcompanante: String(Math.round(Number(e.precio_acompanante) || 0)),
    precioGeneral: String(Math.round(Number(e.precio_general) || 0)),
    cupo: e.cupo_maximo != null ? String(e.cupo_maximo) : '',
    banco: e.pago_banco ?? '',
    cbu: e.pago_cbu ?? '',
    alias: e.pago_alias ?? '',
    titular: e.pago_titular ?? '',
  }
}

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const precio = (v: string) => Number(v || '0')
const onlyDigits = (v: string) => v.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 9)
const cupo = (v: string): number | null => (v === '' ? null : Number(v))
const cupoValido = (v: string) => {
  const n = cupo(v)
  return n === null || (Number.isInteger(n) && n >= CUPO_MIN && n <= CUPO_MAX)
}

/** Every field the API accepts, normalized, so create and edit build it the same way. */
function toPayload(d: Draft): Required<Omit<EventoFormData, 'imagen' | 'fondo'>> {
  return {
    titulo: d.titulo.trim(),
    descripcion: d.descripcion.trim(),
    fecha: d.fecha,
    hora: d.hora,
    ubicacion: d.ubicacion.trim(),
    audiencia: d.audiencia,
    precio_jugador: precio(d.precioJugador),
    precio_acompanante: precio(d.precioAcompanante),
    precio_general: d.audiencia === 'todos' ? precio(d.precioGeneral) : 0,
    cupo_maximo: cupo(d.cupo),
    pago_banco: d.banco.trim(),
    pago_cbu: d.cbu.replace(/\s/g, ''),
    pago_alias: d.alias.trim(),
    pago_titular: d.titular.trim(),
  }
}

function useObjectUrl() {
  const [url, setUrl] = useState<string | null>(null)
  const ref = useRef<string | null>(null)
  useEffect(() => () => {
    if (ref.current) URL.revokeObjectURL(ref.current)
  }, [])
  const replace = (next: string | null) => {
    if (ref.current) URL.revokeObjectURL(ref.current)
    ref.current = next
    setUrl(next)
  }
  return [url, replace] as const
}

function StepHeader({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{hint}</p>
    </div>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      {children}
      {error && <p className={fieldErrorCls}>{error}</p>}
    </div>
  )
}

function PrecioInput({
  value,
  onChange,
  label,
  hint,
  error,
}: {
  value: string
  onChange: (v: string) => void
  label: string
  hint?: string
  error?: string
}) {
  return (
    <Field label={label} error={error}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base font-semibold text-slate-500">$</span>
        <input
          inputMode="numeric"
          value={value}
          onChange={e => onChange(onlyDigits(e.target.value))}
          placeholder="0"
          className={`${inputCls} pl-7`}
        />
      </div>
      {hint && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </Field>
  )
}

function ImagePicker({ label, onPick }: { label: string; onPick: (e: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-primary/5 px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary/10">
      <span className="material-symbols-outlined text-xl">edit</span>
      {label}
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onPick} className="hidden" />
    </label>
  )
}

function ImageDrop({ label, onPick, tall = false }: { label: string; onPick: (e: ChangeEvent<HTMLInputElement>) => void; tall?: boolean }) {
  return (
    <label
      className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/50 bg-primary/5 px-4 py-8 text-primary transition-colors hover:bg-primary/10 cursor-pointer ${
        tall ? 'min-h-[240px]' : 'min-h-[160px]'
      }`}
    >
      <span className="material-symbols-outlined text-4xl">add_a_photo</span>
      <span className="text-sm font-semibold">{label}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onPick} className="hidden" />
    </label>
  )
}

interface EventoWizardProps {
  /** When set, the wizard edits this event (prefilled; only changed fields are sent). */
  evento?: Evento
}

/** "Crear evento" / "Editar evento" as short steps (S12) instead of one long form. */
export default function EventoWizard({ evento }: EventoWizardProps) {
  const router = useRouter()
  const editing = !!evento
  const [initial] = useState<Draft>(() => (evento ? draftFromEvento(evento) : EMPTY_DRAFT))
  const [d, setD] = useState<Draft>(initial)
  const [step, setStep] = useState(0)
  const [tried, setTried] = useState(false)
  const [imagen, setImagen] = useState<File | null>(null)
  const [fondo, setFondo] = useState<File | null>(null)
  const [imagenPreview, setImagenPreview] = useObjectUrl()
  const [fondoPreview, setFondoPreview] = useObjectUrl()
  const [crop, setCrop] = useState<{ file: File; kind: 'imagen' | 'fondo' } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmExit, setConfirmExit] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setD(prev => ({ ...prev, [key]: value }))

  const payload = toPayload(d)
  const hasCost =
    payload.precio_jugador > 0 || payload.precio_acompanante > 0 || (d.audiencia === 'todos' && payload.precio_general > 0)
  const today = todayStr()
  const imagenUrl = imagenPreview ?? evento?.imagen_url ?? null
  const fondoUrl = fondoPreview ?? evento?.fondo_url ?? null

  // Field errors per step; shown after the first "Siguiente" attempt.
  const errors: Record<string, string>[] = [
    {
      ...(!payload.titulo && { titulo: 'Poné un título' }),
      ...(!d.fecha && { fecha: 'Elegí la fecha' }),
      ...(d.fecha && d.fecha < today && d.fecha !== initial.fecha && { fecha: 'La fecha ya pasó' }),
      ...(!d.hora && { hora: 'Elegí la hora de inicio' }),
    },
    {},
    {
      ...(d.audiencia === 'todos' && d.precioGeneral === '' && { precioGeneral: 'Poné el precio general (puede ser 0)' }),
      ...(!cupoValido(d.cupo) && { cupo: `Entre ${CUPO_MIN} y ${CUPO_MAX}` }),
    },
    hasCost
      ? {
          ...(!payload.pago_banco && { banco: 'Poné el banco o billetera' }),
          ...(!payload.pago_titular && { titular: 'Poné a nombre de quién está' }),
          ...(!payload.pago_cbu && !payload.pago_alias && { cbu: 'Poné el CBU/CVU o el alias' }),
          ...(payload.pago_cbu && !/^\d{22}$/.test(payload.pago_cbu) && { cbu: 'El CBU/CVU tiene 22 números' }),
        }
      : {},
    {},
  ]
  const stepErrors = errors[step]
  const err = (key: string) => (tried ? stepErrors[key] : undefined)

  const dirty = JSON.stringify(d) !== JSON.stringify(initial) || !!imagen || !!fondo

  const goTo = (next: number) => {
    setTried(false)
    setError('')
    setStep(next)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleNext = () => {
    if (Object.keys(stepErrors).length > 0) {
      setTried(true)
      return
    }
    goTo(step + 1)
  }

  const pick = (kind: 'imagen' | 'fondo') => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) setCrop({ file, kind })
  }

  const handleCropConfirm = (file: File, previewUrl: string) => {
    if (crop?.kind === 'imagen') {
      setImagen(file)
      setImagenPreview(previewUrl)
    } else {
      setFondo(file)
      setFondoPreview(previewUrl)
    }
    setCrop(null)
  }

  const exit = () => router.push(evento ? `${EVENTOS_BASE}/${evento.id}` : EVENTOS_BASE)

  const requestExit = () => {
    if (saving) return
    if (dirty) setConfirmExit(true)
    else exit()
  }

  const handleSave = async () => {
    const firstInvalid = errors.findIndex(e => Object.keys(e).length > 0)
    if (firstInvalid !== -1) {
      setStep(firstInvalid)
      setTried(true)
      return
    }
    setSaving(true)
    setError('')
    try {
      if (evento) {
        const before = toPayload(initial)
        const changes: EventoFormData = {}
        for (const key of Object.keys(payload) as (keyof typeof payload)[]) {
          if (payload[key] !== before[key]) (changes as Record<string, unknown>)[key] = payload[key]
        }
        if (imagen) changes.imagen = imagen
        if (fondo) changes.fondo = fondo
        if (Object.keys(changes).length > 0) await updateEvento(evento.id, changes)
        router.push(`${EVENTOS_BASE}/${evento.id}`)
      } else {
        const form: EventoFormData = { ...payload, imagen, fondo }
        if (d.audiencia !== 'todos') delete form.precio_general
        if (form.cupo_maximo === null) delete form.cupo_maximo
        const nuevo = await createEvento(form)
        router.push(`${EVENTOS_BASE}/${nuevo.id}`)
      }
    } catch (e) {
      setError(errMsg(e, editing ? 'No se pudo guardar el evento' : 'No se pudo crear el evento'))
      setSaving(false)
    }
  }

  const last = step === STEPS.length - 1

  return (
    <div ref={topRef} className="mx-auto max-w-2xl scroll-mt-20 space-y-5 pb-28 sm:pb-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={requestExit}
          aria-label="Salir"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
            {editing ? 'Editar evento' : 'Crear evento'}
          </h1>
          <p className="text-sm font-semibold text-primary">
            Paso {step + 1} de {STEPS.length} · {STEPS[step]}
          </p>
        </div>
      </div>

      {/* Step indicator (same look as the announcements wizard) */}
      <ol className="flex items-center gap-2" aria-label="Pasos">
        {STEPS.map((label, i) => {
          const current = i === step
          return (
            <li key={label} className="min-w-0 flex-1" aria-current={current ? 'step' : undefined}>
              <div className={`h-1.5 rounded-full transition-colors ${i <= step ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-700'}`} />
              <p className={`mt-1.5 truncate text-xs font-semibold ${current ? 'text-primary' : 'text-slate-400 dark:text-slate-500'}`}>
                <span className="sm:hidden">{current ? `${i + 1}. ${label}` : i + 1}</span>
                <span className="hidden sm:inline">
                  {i + 1}. {label}
                </span>
              </p>
            </li>
          )
        })}
      </ol>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-700 dark:bg-slate-800">
        {step === 0 && (
          <section className="space-y-4">
            <StepHeader title="¿Qué evento es?" hint="Nombre, cuándo empieza y dónde." />
            <Field label="Título" error={err('titulo')}>
              <input
                value={d.titulo}
                onChange={e => set('titulo', e.target.value)}
                maxLength={200}
                placeholder="Ej: Gala de fin de año"
                className={inputCls}
              />
            </Field>
            <Field label="Descripción (opcional)">
              <textarea
                value={d.descripcion}
                onChange={e => set('descripcion', e.target.value)}
                rows={4}
                maxLength={5000}
                placeholder="Contá de qué se trata, qué incluye, cómo ir vestido…"
                className={`${inputCls} h-auto resize-none py-2.5`}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fecha" error={err('fecha')}>
                <DatePicker value={d.fecha} onChange={v => set('fecha', v)} hasError={!!err('fecha')} size="responsive" />
              </Field>
              <Field label="Hora de inicio" error={err('hora')}>
                <TimePicker value={d.hora} onChange={v => set('hora', v)} hasError={!!err('hora')} />
              </Field>
            </div>
            <Field label="Lugar (opcional)">
              <input
                value={d.ubicacion}
                onChange={e => set('ubicacion', e.target.value)}
                maxLength={300}
                placeholder="Ej: Salón del club, Av. Siempre Viva 123"
                className={inputCls}
              />
            </Field>
          </section>
        )}

        {step === 1 && (
          <section className="space-y-4">
            <StepHeader title="Imagen del evento" hint="Ayuda a reconocerlo rápido en la lista. Podés saltear este paso." />
            {imagenUrl ? (
              <>
                <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                  <SafeImage src={imagenUrl} alt="Imagen del evento" icon="celebration" className="h-full w-full object-cover" />
                </div>
                <ImagePicker label="Cambiar imagen" onPick={pick('imagen')} />
              </>
            ) : (
              <ImageDrop label="Sacar foto o elegir imagen" onPick={pick('imagen')} />
            )}
          </section>
        )}

        {step === 2 && (
          <section className="space-y-5">
            <StepHeader title="¿Quiénes pueden ir?" hint="Elegí a quién le aparece el evento y cuánto paga cada uno." />
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Destinatarios">
              {(
                [
                  {
                    id: 'jugadores',
                    icon: 'sports_soccer',
                    title: 'Solo jugadores',
                    hint: 'Están en un equipo (jugador o delegado) o tienen el seguro pagado.',
                  },
                  { id: 'todos', icon: 'groups', title: 'Todo el mundo', hint: 'Cualquiera con la app. Quien no es jugador paga el precio general.' },
                ] as const
              ).map(opt => {
                const active = d.audiencia === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => set('audiencia', opt.id)}
                    className={`flex min-h-24 flex-col items-start gap-1 rounded-2xl border-2 p-4 text-left transition-colors ${
                      active
                        ? 'border-primary bg-primary/10'
                        : 'border-slate-200 hover:border-primary/40 dark:border-slate-700'
                    }`}
                  >
                    <span className="flex w-full items-center gap-2">
                      <span className={`material-symbols-outlined text-2xl ${active ? 'text-primary' : 'text-slate-500'}`}>{opt.icon}</span>
                      <span className="flex-1 text-base font-bold text-slate-900 dark:text-white">{opt.title}</span>
                      <span className={`material-symbols-outlined ${active ? 'text-primary' : 'text-slate-300 dark:text-slate-600'}`}>
                        {active ? 'radio_button_checked' : 'radio_button_unchecked'}
                      </span>
                    </span>
                    <span className="text-sm text-slate-600 dark:text-slate-300">{opt.hint}</span>
                  </button>
                )
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <PrecioInput
                label="Entrada jugador"
                value={d.precioJugador}
                onChange={v => set('precioJugador', v)}
                hint="0 = gratis"
              />
              <PrecioInput
                label="Entrada acompañante"
                value={d.precioAcompanante}
                onChange={v => set('precioAcompanante', v)}
                hint="Cada uno puede sumar 1 acompañante"
              />
              {d.audiencia === 'todos' && (
                <PrecioInput
                  label="Entrada general"
                  value={d.precioGeneral}
                  onChange={v => set('precioGeneral', v)}
                  hint="Para quien no es jugador"
                  error={err('precioGeneral')}
                />
              )}
            </div>
            {/* Shown while typing: empty is valid, so there is nothing to nag about up front */}
            <Field label="Máximo de inscripciones" error={errors[2].cupo}>
              <input
                inputMode="numeric"
                value={d.cupo}
                onChange={e => set('cupo', onlyDigits(e.target.value).slice(0, 5))}
                placeholder="Sin límite"
                aria-invalid={!!errors[2].cupo}
                className={inputCls}
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Opcional. Entre 1 y 20000. Vacío = sin límite.</p>
            </Field>
          </section>
        )}

        {step === 3 && (
          <section className="space-y-4">
            <StepHeader
              title="Datos para transferir"
              hint={hasCost ? 'Los ven quienes tienen que pagar su entrada.' : 'Todas las entradas son gratis: podés saltear este paso.'}
            />
            <Field label="Banco o billetera" error={err('banco')}>
              <input
                value={d.banco}
                onChange={e => set('banco', e.target.value)}
                maxLength={100}
                placeholder="Ej: Mercado Pago"
                className={inputCls}
              />
            </Field>
            <Field label="CBU / CVU" error={err('cbu')}>
              <input
                inputMode="numeric"
                value={d.cbu}
                onChange={e => set('cbu', e.target.value.replace(/[^\d\s]/g, '').slice(0, 26))}
                placeholder="22 números"
                className={inputCls}
              />
            </Field>
            <Field label="Alias">
              <input
                value={d.alias}
                onChange={e => set('alias', e.target.value)}
                maxLength={60}
                autoCapitalize="none"
                placeholder="Ej: club.plaza.fiesta"
                className={inputCls}
              />
            </Field>
            <Field label="A nombre de" error={err('titular')}>
              <input
                value={d.titular}
                onChange={e => set('titular', e.target.value)}
                maxLength={150}
                placeholder="Titular de la cuenta"
                className={inputCls}
              />
            </Field>
          </section>
        )}

        {step === 4 && (
          <section className="space-y-4">
            <StepHeader title="Tarjeta de invitación" hint="Elegí un fondo vertical. Así se ve la entrada con el QR." />
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div
                className="shrink-0 overflow-hidden rounded-3xl"
                style={{ width: 360 * PREVIEW_SCALE, height: 640 * PREVIEW_SCALE }}
                aria-label="Vista previa de la invitación"
              >
                <div style={{ transform: `scale(${PREVIEW_SCALE})`, transformOrigin: 'top left' }}>
                  <InvitacionCard
                    titulo={payload.titulo || 'Tu evento'}
                    fecha={d.fecha || today}
                    hora={d.hora || null}
                    ubicacion={payload.ubicacion || null}
                    fondoUrl={fondoUrl}
                    nombre="Juan Pérez"
                    dni="12345678"
                    tipo="jugador"
                    estado="habilitado"
                    qr={`${'12345678'}-preview`}
                  />
                </div>
              </div>
              <div className="w-full space-y-3">
                {fondoUrl ? (
                  <ImagePicker label="Cambiar fondo" onPick={pick('fondo')} />
                ) : (
                  <ImageDrop label="Elegir imagen de fondo" onPick={pick('fondo')} tall />
                )}
                <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-900/40 dark:text-slate-300">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">Resumen</p>
                  <p>{d.audiencia === 'todos' ? 'Para todo el mundo' : 'Solo jugadores'}</p>
                  <p>
                    Jugador {payload.precio_jugador > 0 ? formatPesos(payload.precio_jugador) : 'gratis'} · Acompañante{' '}
                    {payload.precio_acompanante > 0 ? formatPesos(payload.precio_acompanante) : 'gratis'}
                    {d.audiencia === 'todos' &&
                      ` · General ${payload.precio_general > 0 ? formatPesos(payload.precio_general) : 'gratis'}`}
                  </p>
                  <p>
                    {payload.cupo_maximo !== null
                      ? `Máximo ${payload.cupo_maximo.toLocaleString('es-AR')} inscripciones`
                      : 'Sin límite de inscripciones'}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        <ErrorNote message={error} />
      </div>

      {/* Sticky on phones so Siguiente is always reachable */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 dark:border-slate-700 dark:bg-slate-900/95 sm:dark:bg-transparent">
        {step > 0 ? (
          <button type="button" onClick={() => goTo(step - 1)} disabled={saving} className={secondaryBtn}>
            <span className="material-symbols-outlined text-lg">arrow_back</span>
            Atrás
          </button>
        ) : (
          <button type="button" onClick={requestExit} disabled={saving} className={secondaryBtn}>
            Cancelar
          </button>
        )}
        {last ? (
          <button type="button" onClick={handleSave} disabled={saving} className={primaryBtn}>
            {saving ? <Spinner /> : <span className="material-symbols-outlined text-lg">{editing ? 'save' : 'celebration'}</span>}
            {editing ? 'Guardar cambios' : 'Crear evento'}
          </button>
        ) : (
          <button type="button" onClick={handleNext} className={primaryBtn}>
            Siguiente
            <span className="material-symbols-outlined text-lg">arrow_forward</span>
          </button>
        )}
      </div>

      {crop && (
        <ImageCropper
          file={crop.file}
          aspect={crop.kind === 'imagen' ? IMAGEN_WIDTH / IMAGEN_HEIGHT : INVITACION_ASPECT}
          outputWidth={crop.kind === 'imagen' ? IMAGEN_WIDTH : INVITACION_FONDO_SIZE.width}
          outputHeight={crop.kind === 'imagen' ? IMAGEN_HEIGHT : INVITACION_FONDO_SIZE.height}
          maxBytes={crop.kind === 'imagen' ? IMAGEN_MAX_BYTES : FONDO_MAX_BYTES}
          fillBackground="#0f172a"
          onConfirm={handleCropConfirm}
          onCancel={() => setCrop(null)}
        />
      )}

      {confirmExit && (
        <ConfirmModal
          title="¿Salir sin guardar?"
          message={editing ? 'Los cambios no se guardaron.' : 'El evento todavía no se creó. Si salís, se pierde lo que cargaste.'}
          confirmLabel="Salir"
          busy={false}
          error=""
          onConfirm={exit}
          onClose={() => setConfirmExit(false)}
        />
      )}
    </div>
  )
}

