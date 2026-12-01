import { Navigate, Outlet, useLocation } from 'react-router'
import { FullPageSpinner } from '@/components/ui/spinner'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { ForbiddenPage } from '@/pages/ForbiddenPage'

/** Propušta samo prijavljene korisnike sa jednom od navedenih uloga. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  if (status === 'unknown') return <FullPageSpinner />

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/prijava?next=${next}`} replace />
  }

  if (!roles.includes(user.role)) return <ForbiddenPage />

  return <Outlet />
}
