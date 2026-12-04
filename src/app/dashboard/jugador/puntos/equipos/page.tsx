// Hidden for feature/fiesta (S1): "Apoyá a tu equipo" disabled; restore by uncommenting.
// import EquiposClasificacion from '@/components/jugador/puntos/EquiposClasificacion'
//
// export default function EquiposPuntosPage() {
//   return (
//     <div className="mx-auto max-w-2xl space-y-2">
//       <EquiposClasificacion />
//     </div>
//   )
// }

import { redirect } from 'next/navigation'

export default function EquiposPuntosPage() {
  redirect('/dashboard/jugador/puntos')
}
