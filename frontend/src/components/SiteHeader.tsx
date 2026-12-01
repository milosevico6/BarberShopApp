import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { useLogout } from '@/features/auth/api'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { useSalon } from '@/features/salon/api'
import { cn } from '@/lib/utils'
import { ThemeToggle } from './ThemeToggle'
import { Button } from './ui/button'

type NavItem = { to: string; label: string }

const PUBLIC_NAV: NavItem[] = [
  { to: '/usluge', label: 'Usluge' },
  { to: '/frizeri', label: 'Frizeri' },
]

const ROLE_NAV: Record<Role, NavItem[]> = {
  Client: [
    { to: '/moji-termini', label: 'Moji termini' },
    { to: '/profil', label: 'Profil' },
  ],
  Barber: [{ to: '/raspored', label: 'Raspored' }],
  Admin: [
    { to: '/admin/termini', label: 'Termini' },
    { to: '/admin/usluge', label: 'Usluge' },
    { to: '/admin/frizeri', label: 'Frizeri' },
    { to: '/admin/radno-vreme', label: 'Radno vreme' },
    { to: '/admin/statistika', label: 'Statistika' },
  ],
}

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    'rounded-control px-3 py-2 text-[0.9375rem] transition-colors hover:bg-chrome-soft',
    isActive ? 'font-semibold text-ink' : 'text-ink-muted',
  )
}

export function SiteHeader() {
  const { data: salon } = useSalon()
  const user = useAuthStore((s) => s.user)
  const status = useAuthStore((s) => s.status)
  const logout = useLogout()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  // Zatvori mobilni meni pri promeni strane.
  useEffect(() => setMenuOpen(false), [location.pathname])

  const items = user
    ? [...(user.role === 'Admin' ? [] : PUBLIC_NAV), ...ROLE_NAV[user.role]]
    : PUBLIC_NAV
  const showBookCta = !user || user.role === 'Client'

  const onLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/') })

  const account =
    status === 'unknown' ? null : user ? (
      <div className="flex items-center gap-1">
        <span className="hidden px-2 text-sm text-ink-muted lg:inline">{user.firstName}</span>
        <Button variant="ghost" size="sm" onClick={onLogout} disabled={logout.isPending}>
          Odjava
        </Button>
      </div>
    ) : (
      <Button variant="ghost" size="sm" asChild>
        <Link to="/prijava">Prijava</Link>
      </Button>
    )

  return (
    <header className="border-b border-chrome">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Link
          to="/"
          className="mr-auto font-sign text-2xl leading-none font-bold tracking-[0.02em] sm:mr-4"
        >
          {salon?.name ?? 'Berbernica'}
        </Link>

        <nav aria-label="Glavna navigacija" className="mr-auto hidden items-center gap-1 md:flex">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} className={navClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <ThemeToggle />
        <div className="hidden md:block">{account}</div>
        {showBookCta && (
          <Button size="sm" asChild className="hidden sm:inline-flex">
            <Link to="/zakazi">Zakažite termin</Link>
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Zatvori meni' : 'Otvori meni'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X /> : <Menu />}
        </Button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-menu"
          aria-label="Glavna navigacija"
          className="grid gap-1 border-t border-chrome px-4 py-3 md:hidden"
        >
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} className={navClass}>
              {item.label}
            </NavLink>
          ))}
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-chrome pt-3">
            {account}
            {showBookCta && (
              <Button size="sm" asChild>
                <Link to="/zakazi">Zakažite termin</Link>
              </Button>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
