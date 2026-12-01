import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth/store'
import { clientAuthFixture } from '@/mocks/data'
import { problem } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { BookingPage } from './BookingPage'

// Real-time je dodatak; u testovima nema SignalR servera.
vi.mock('@/lib/signalr', () => ({
  onHubEvent: () => () => {},
  watchDay: () => () => {},
  reconnectHub: async () => {},
}))

function renderBooking({ signedIn }: { signedIn: boolean }) {
  useAuthStore.setState(
    signedIn
      ? { status: 'authenticated', accessToken: 'test-access-token', user: clientAuthFixture.user }
      : { status: 'anonymous', accessToken: null, user: null },
  )
  const router = createMemoryRouter(
    [
      { path: '/zakazi', element: <BookingPage /> },
      { path: '/prijava', element: <h1>Prijava</h1> },
    ],
    { initialEntries: ['/zakazi'] },
  )
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), router }
}

/** Prolazi korake 1–3: usluga, frizer, prvi slobodan termin. */
async function pickServiceBarberAndSlot(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /Muško šišanje/ }))
  await user.click(await screen.findByRole('button', { name: /Bilo koji frizer/ }))
  const slots = await screen.findAllByRole('button', { name: /^\d{2}:\d{2}$/ })
  await user.click(slots[0] as HTMLElement)
}

describe('BookingPage', () => {
  it('vodi klijenta kroz korake i zakazuje termin', async () => {
    const { user } = renderBooking({ signedIn: true })

    await pickServiceBarberAndSlot(user)
    await user.click(await screen.findByRole('button', { name: 'Potvrdite termin' }))

    expect(await screen.findByRole('heading', { name: 'Termin je zakazan' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('status')).getByText(/Muško šišanje · Marko Petrović/),
    ).toBeInTheDocument()
  })

  it('nudi samo frizere koji rade izabranu uslugu', async () => {
    const { user } = renderBooking({ signedIn: true })

    await user.click(await screen.findByRole('button', { name: /Brijanje britvom/ }))

    expect(await screen.findByRole('button', { name: /Marko Petrović/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Nikola Jovanović/ })).not.toBeInTheDocument()
  })

  it('gosta šalje na prijavu i pamti izabrani termin u adresi', async () => {
    const { user, router } = renderBooking({ signedIn: false })

    await pickServiceBarberAndSlot(user)
    await user.click(await screen.findByRole('link', { name: 'Prijavite se i potvrdite' }))

    expect(await screen.findByRole('heading', { name: 'Prijava' })).toBeInTheDocument()
    const next = new URLSearchParams(router.state.location.search).get('next') ?? ''
    expect(next).toMatch(/^\/zakazi\?/)
    expect(next).toContain('usluga=')
    expect(next).toContain('vreme=')
  })

  it('kad je termin u međuvremenu zauzet, prikazuje poruku i vraća na izbor termina', async () => {
    server.use(
      http.post('*/api/appointments', () =>
        problem(409, 'slot-taken', 'Termin više nije slobodan', 'Izaberite drugi termin.'),
      ),
    )
    const { user } = renderBooking({ signedIn: true })

    await pickServiceBarberAndSlot(user)
    await user.click(await screen.findByRole('button', { name: 'Potvrdite termin' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Termin više nije slobodan')
    expect(await screen.findAllByRole('button', { name: /^\d{2}:\d{2}$/ })).not.toHaveLength(0)
  })
})
