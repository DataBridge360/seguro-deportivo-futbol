import type { InscripcionEstado } from '@/lib/eventosApi'
import { estadoBadge } from './utils'

export default function EstadoBadge({ estado }: { estado: InscripcionEstado }) {
  const badge = estadoBadge[estado]
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full ${badge.className}`}>
      <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
        {badge.icon}
      </span>
      {badge.label}
    </span>
  )
}
