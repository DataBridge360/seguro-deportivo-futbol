import { NavItem, User, UserRole } from '@/types'

export const navigationItems: NavItem[] = [
  // Dashboard (todos menos productor)
  {
    label: 'Inicio',
    href: '/dashboard',
    icon: 'Home',
    materialIcon: 'home',
    roles: ['admin', 'jugador']
  },

  // Admin
  {
    label: 'Usuarios',
    href: '/dashboard/admin/usuarios',
    icon: 'Users',
    materialIcon: 'group',
    roles: ['admin']
  },
  {
    label: 'Reportes',
    href: '/dashboard/admin/reportes',
    icon: 'BarChart3',
    materialIcon: 'bar_chart',
    roles: ['admin']
  },
  {
    label: 'Cajas',
    href: '/dashboard/admin/cajas',
    icon: 'ScanLine',
    materialIcon: 'point_of_sale',
    roles: ['admin']
  },
  {
    label: 'Configuración',
    href: '/dashboard/admin/configuracion',
    icon: 'Settings',
    materialIcon: 'settings',
    roles: ['admin']
  },

  // Productor
  {
    label: 'Jugadores',
    href: '/dashboard/productor/jugadores',
    icon: 'Users',
    materialIcon: 'groups',
    roles: ['productor', 'developer']
  },
  {
    label: 'Equipos',
    href: '/dashboard/productor/equipos',
    icon: 'Shield',
    materialIcon: 'shield',
    roles: ['productor', 'developer']
  },
  {
    label: 'Categorías',
    href: '/dashboard/productor/categorias',
    icon: 'Tag',
    materialIcon: 'category',
    roles: ['productor', 'developer']
  },
  {
    label: 'Torneos',
    href: '/dashboard/productor/torneos',
    icon: 'Trophy',
    materialIcon: 'emoji_events',
    roles: ['productor', 'developer']
  },
  {
    label: 'Perfil',
    href: '/dashboard/productor/perfil',
    icon: 'User',
    materialIcon: 'person',
    roles: ['productor', 'developer']
  },

  // Club
  {
    label: 'Jugadores',
    href: '/dashboard/club/jugadores',
    icon: 'Users',
    materialIcon: 'groups',
    roles: ['club']
  },
  {
    label: 'Torneos y equipos',
    href: '/dashboard/club/torneos',
    icon: 'Trophy',
    materialIcon: 'emoji_events',
    roles: ['club'],
    matchPaths: ['/dashboard/club/equipos']
  },
  {
    label: 'Puntos',
    href: '/dashboard/club/puntos',
    icon: 'Star',
    materialIcon: 'stars',
    roles: ['club']
  },
  {
    label: 'Eventos',
    href: '/dashboard/club/eventos',
    icon: 'PartyPopper',
    materialIcon: 'celebration',
    roles: ['club']
  },
  {
    label: 'Cajas',
    href: '/dashboard/club/cajas',
    icon: 'ScanLine',
    materialIcon: 'point_of_sale',
    roles: ['club'],
    fullAccessOnly: true
  },
  {
    label: 'Comunicación',
    href: '/dashboard/club/comunicacion',
    icon: 'Megaphone',
    materialIcon: 'campaign',
    roles: ['club']
  },
  {
    label: 'Perfil',
    href: '/dashboard/club/perfil',
    icon: 'User',
    materialIcon: 'person',
    roles: ['club']
  },

  // Jugador
  {
    label: 'Cupones',
    href: '/dashboard/jugador/cupones',
    icon: 'Ticket',
    materialIcon: 'confirmation_number',
    roles: ['jugador']
  },
  {
    label: 'Torneos',
    href: '/dashboard/jugador/torneos',
    icon: 'Trophy',
    materialIcon: 'emoji_events',
    roles: ['jugador']
  },
  {
    label: 'Documentos',
    href: '/dashboard/jugador/documentos',
    icon: 'FileText',
    materialIcon: 'description',
    roles: ['jugador']
  },
  {
    label: 'Perfil',
    href: '/dashboard/jugador/perfil',
    icon: 'User',
    materialIcon: 'person',
    roles: ['jugador']
  },

  // Cantina
  {
    label: 'Caja',
    href: '/dashboard/cantina/cupones',
    icon: 'ScanLine',
    materialIcon: 'point_of_sale',
    roles: ['cantina']
  },
  {
    label: 'Notificaciones',
    href: '/dashboard/cantina/notificaciones',
    icon: 'Bell',
    materialIcon: 'notifications',
    roles: ['cantina']
  },
  {
    label: 'Perfil',
    href: '/dashboard/cantina/perfil',
    icon: 'User',
    materialIcon: 'person',
    roles: ['cantina']
  },

  // Verificador (seguridad en la puerta de los eventos)
  {
    label: 'Escanear',
    href: '/dashboard/verificador',
    icon: 'ScanLine',
    materialIcon: 'qr_code_scanner',
    roles: ['verificador']
  },
]

export function getNavigationForRole(role: UserRole, accesoLimitado = false): NavItem[] {
  return navigationItems.filter(item => item.roles.includes(role) && !(accesoLimitado && item.fullAccessOnly))
}

// Jugadores con debe_cambiar_password=true deben completar sus datos antes de
// acceder al resto de la app.
export function getPostLoginRoute(user: User): string {
  if (user.role === 'jugador' && user.debe_cambiar_password) {
    return '/completar-datos'
  }
  return getDefaultRouteForRole(user.role)
}

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/dashboard'
    case 'productor':
    case 'developer':
      return '/dashboard/productor/jugadores'
    case 'club':
      return '/dashboard/club/torneos'
    case 'jugador':
      return '/dashboard'
    case 'cantina':
      return '/dashboard/cantina/cupones'
    case 'verificador':
      return '/dashboard/verificador'
    default:
      return '/dashboard'
  }
}

export const roleRoutes: Record<UserRole, string[]> = {
  admin: ['/dashboard', '/dashboard/admin'],
  productor: ['/dashboard', '/dashboard/productor'],
  club: ['/dashboard', '/dashboard/club'],
  jugador: ['/dashboard', '/dashboard/jugador'],
  cantina: ['/dashboard', '/dashboard/cantina'],
  developer: ['/dashboard', '/dashboard/productor'],
  verificador: ['/dashboard/verificador'],
}
