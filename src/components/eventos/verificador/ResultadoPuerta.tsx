'use client'

// Full-screen, high-contrast result (S26, S27, S31, D6, D9).
import { formatHora, tipoLabel, type Verdict } from './logic'

interface Props {
  verdict: Verdict
  onScanAgain: () => void
  onDone: () => void
}

const FILL = { fontVariationSettings: "'FILL' 1" } as const

export default function ResultadoPuerta({ verdict, onScanAgain, onDone }: Props) {
  const ok = verdict.kind === 'autorizado'
  const invitado = verdict.kind === 'autorizado' || verdict.kind === 'no_autorizado' ? verdict.invitado : null

  let icon = 'cancel'
  let title = 'NO AUTORIZADO'
  let detail: string | null = null
  if (verdict.kind === 'autorizado') {
    icon = 'check_circle'
    title = 'AUTORIZADO'
  } else if (verdict.kind === 'qr_invalido') {
    icon = 'qr_code_2'
    title = 'QR no válido'
  } else if (verdict.kind === 'no_esta') {
    icon = 'person_off'
    title = 'No está en la lista'
  } else {
    detail = verdict.motivo
  }

  return (
    <div
      role="alert"
      className={`fixed inset-0 z-[60] flex flex-col text-white ${ok ? 'bg-emerald-700' : 'bg-red-700'}`}
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-6 pt-[max(1.5rem,env(safe-area-inset-top))] text-center">
        <span className="material-symbols-outlined text-[96px] leading-none" style={FILL}>
          {icon}
        </span>
        <p className="text-4xl font-black tracking-tight">{title}</p>
        {detail && <p className="text-2xl font-bold first-letter:uppercase">{detail}</p>}

        {invitado && (
          <div className="mt-4 w-full max-w-sm space-y-1 rounded-3xl bg-black/25 px-5 py-5">
            <p className="text-3xl font-bold leading-tight break-words">{invitado.nombre}</p>
            <p className="text-2xl font-semibold tabular-nums">DNI {invitado.dni}</p>
            <p className="text-lg font-medium">{tipoLabel(invitado.tipo)}</p>
            {invitado.invitado_por_nombre && (
              <p className="text-base">Invitado por {invitado.invitado_por_nombre}</p>
            )}
          </div>
        )}

        {verdict.kind === 'no_esta' && (
          <p className="mt-2 text-2xl font-semibold tabular-nums">DNI {verdict.dni}</p>
        )}

        {verdict.kind === 'autorizado' && verdict.ingresoPrevio && (
          <p className="mt-1 flex items-center justify-center gap-2 text-lg font-medium">
            <span className="material-symbols-outlined text-2xl">schedule</span>
            Ya ingresó a las {formatHora(verdict.ingresoPrevio)}
          </p>
        )}
      </div>

      <div className="space-y-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <button
          type="button"
          onClick={onScanAgain}
          className={`flex h-20 w-full items-center justify-center gap-3 rounded-3xl bg-white text-2xl font-black shadow-lg active:scale-[0.98] ${ok ? 'text-emerald-800' : 'text-red-800'}`}
        >
          <span className="material-symbols-outlined text-4xl">qr_code_scanner</span>
          Escanear otro
        </button>
        <button
          type="button"
          onClick={onDone}
          className="flex h-12 w-full items-center justify-center rounded-2xl text-base font-semibold text-white/90 active:bg-black/20"
        >
          Volver
        </button>
      </div>
    </div>
  )
}
