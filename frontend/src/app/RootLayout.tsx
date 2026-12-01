import { Outlet } from 'react-router'
import { SiteHeader } from '@/components/SiteHeader'
import { Toaster } from '@/components/Toaster'
import { useStaffNotifications } from '@/features/realtime/hooks'
import { useSalon } from '@/features/salon/api'

export function RootLayout() {
  const { data: salon } = useSalon()
  useStaffNotifications()

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#sadrzaj"
        className="sr-only z-50 rounded-control bg-accent px-4 py-2 text-accent-ink focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Preskoči na sadržaj
      </a>
      <SiteHeader />
      <main id="sadrzaj" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
      {salon && (
        <footer className="border-t border-chrome">
          <div className="mx-auto grid max-w-6xl gap-1 px-4 py-6 text-sm text-ink-muted sm:flex sm:gap-6 sm:px-6">
            <span>{salon.name}</span>
            <span>{salon.address}</span>
            <a className="hover:text-ink" href={`tel:${salon.phone.replace(/\s/g, '')}`}>
              {salon.phone}
            </a>
          </div>
        </footer>
      )}
      <Toaster />
    </div>
  )
}
