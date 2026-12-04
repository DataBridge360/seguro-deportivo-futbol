// Hidden for feature/fiesta (S1): "Apoyá a tu equipo" disabled; restore by uncommenting.
// 'use client'
//
// import { useEffect } from 'react'
// import { useRouter } from 'next/navigation'
//
// export default function ApoyarPage() {
//   const router = useRouter()
//   useEffect(() => {
//     const torneo = new URLSearchParams(window.location.search).get('torneo')
//     const qs = torneo ? `?torneo=${encodeURIComponent(torneo)}` : ''
//     router.replace(`/dashboard/jugador/puntos/equipos${qs}`)
//   }, [router])
//   return null
// }

import { redirect } from 'next/navigation'

export default function ApoyarPage() {
  redirect('/dashboard/jugador/puntos')
}
