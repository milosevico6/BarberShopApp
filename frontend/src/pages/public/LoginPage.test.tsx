import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/store'
import { LoginPage } from './LoginPage'

function renderLogin(initialPath = '/prijava') {
  useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null })
  const router = createMemoryRouter(
    [
      { path: '/prijava', element: <LoginPage /> },
      { path: '/moji-termini', element: <h1>Moji termini</h1> },
      { path: '/zakazi', element: <h1>Zakazivanje</h1> },
      { path: '/registracija', element: <h1>Registracija</h1> },
    ],
    { initialEntries: [initialPath] },
  )
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { user: userEvent.setup() }
}

describe('LoginPage', () => {
  it('shows field errors without calling the server', async () => {
    const { user } = renderLogin()

    await user.click(screen.getByRole('button', { name: 'Prijavite se' }))

    expect(screen.getByText('Email je obavezan.')).toBeInTheDocument()
    expect(screen.getByText('Lozinka je obavezna.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows the server message for wrong credentials', async () => {
    const { user } = renderLogin()

    await user.type(screen.getByLabelText('Email'), 'klijent@barberbook.local')
    await user.type(screen.getByLabelText('Lozinka'), 'pogresna')
    await user.click(screen.getByRole('button', { name: 'Prijavite se' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Pogrešan email ili lozinka')
  })

  it('signs in and goes to the client home', async () => {
    const { user } = renderLogin()

    await user.type(screen.getByLabelText('Email'), 'klijent@barberbook.local')
    await user.type(screen.getByLabelText('Lozinka'), 'Klijent123!')
    await user.click(screen.getByRole('button', { name: 'Prijavite se' }))

    expect(await screen.findByRole('heading', { name: 'Moji termini' })).toBeInTheDocument()
    expect(useAuthStore.getState().user?.role).toBe('Client')
  })

  it('returns to ?next= after signing in', async () => {
    const { user } = renderLogin('/prijava?next=%2Fzakazi')

    await user.type(screen.getByLabelText('Email'), 'klijent@barberbook.local')
    await user.type(screen.getByLabelText('Lozinka'), 'Klijent123!')
    await user.click(screen.getByRole('button', { name: 'Prijavite se' }))

    expect(await screen.findByRole('heading', { name: 'Zakazivanje' })).toBeInTheDocument()
  })

  it('keeps the next path on the register link', async () => {
    renderLogin('/prijava?next=%2Fzakazi')
    expect(screen.getByRole('link', { name: 'Napravite nalog' })).toHaveAttribute(
      'href',
      '/registracija?next=%2Fzakazi',
    )
  })
})
