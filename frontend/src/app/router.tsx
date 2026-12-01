import { createBrowserRouter, type RouteObject } from 'react-router'
import { FullPageSpinner } from '@/components/ui/spinner'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { AdminAppointmentsPage } from '@/pages/admin/AdminAppointmentsPage'
import { AdminBarbersPage } from '@/pages/admin/AdminBarbersPage'
import { AdminHoursPage } from '@/pages/admin/AdminHoursPage'
import { AdminServicesPage } from '@/pages/admin/AdminServicesPage'
import { SchedulePage } from '@/pages/barber/SchedulePage'
import { MyAppointmentsPage } from '@/pages/client/MyAppointmentsPage'
import { ProfilePage } from '@/pages/client/ProfilePage'
import { BarbersPage } from '@/pages/public/BarbersPage'
import { BookingPage } from '@/pages/public/BookingPage'
import { HomePage } from '@/pages/public/HomePage'
import { LoginPage } from '@/pages/public/LoginPage'
import { RegisterPage } from '@/pages/public/RegisterPage'
import { ServicesPage } from '@/pages/public/ServicesPage'
import { RequireRole } from './RequireRole'
import { RootLayout } from './RootLayout'

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      // Javno
      { index: true, element: <HomePage /> },
      { path: 'usluge', element: <ServicesPage /> },
      { path: 'frizeri', element: <BarbersPage /> },
      { path: 'zakazi', element: <BookingPage /> },
      { path: 'prijava', element: <LoginPage /> },
      { path: 'registracija', element: <RegisterPage /> },

      // Klijent
      {
        element: <RequireRole roles={['Client']} />,
        children: [
          { path: 'moji-termini', element: <MyAppointmentsPage /> },
          { path: 'profil', element: <ProfilePage /> },
        ],
      },

      // Frizer
      {
        element: <RequireRole roles={['Barber']} />,
        children: [{ path: 'raspored', element: <SchedulePage /> }],
      },

      // Admin
      {
        path: 'admin',
        element: <RequireRole roles={['Admin']} />,
        children: [
          { path: 'termini', element: <AdminAppointmentsPage /> },
          { path: 'usluge', element: <AdminServicesPage /> },
          { path: 'frizeri', element: <AdminBarbersPage /> },
          { path: 'radno-vreme', element: <AdminHoursPage /> },
          {
            path: 'statistika',
            // Recharts je velik i treba samo adminu → poseban chunk.
            lazy: async () => ({
              Component: (await import('@/pages/admin/AdminStatsPage')).AdminStatsPage,
            }),
            hydrateFallbackElement: <FullPageSpinner />,
          },
        ],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
