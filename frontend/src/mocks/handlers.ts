import { http, HttpResponse } from 'msw'
import {
  appointmentFixture,
  barberFixtures,
  clientAuthFixture,
  salonFixture,
  serviceFixtures,
} from './data'

export const problem = (status: number, code: string, title: string, detail?: string) =>
  HttpResponse.json(
    { type: `https://barberbook/errors/${code}`, title, status, detail },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )

/** Podrazumevani handleri za testove; pojedinačni testovi ih menjaju sa server.use(...). */
export const handlers = [
  http.get('*/api/salon', () => HttpResponse.json(salonFixture)),
  http.get('*/api/services', () => HttpResponse.json(serviceFixtures)),
  http.get('*/api/barbers', () => HttpResponse.json(barberFixtures)),

  // Slobodan je samo prvi traženi dan, sa dva termina.
  http.get('*/api/availability/days', ({ request }) => {
    const from = new URL(request.url).searchParams.get('from')
    return HttpResponse.json({ dates: [from] })
  }),
  http.get('*/api/availability', ({ request }) => {
    const date = new URL(request.url).searchParams.get('date')
    const barberIds = barberFixtures.map((b) => b.id)
    return HttpResponse.json({
      date,
      slots: [
        { startsAt: `${date}T10:00:00.000Z`, barberIds },
        { startsAt: `${date}T10:15:00.000Z`, barberIds },
      ],
    })
  }),

  http.post('*/api/appointments', async ({ request }) => {
    const body = (await request.json()) as { startsAt: string }
    return HttpResponse.json(appointmentFixture({ startsAt: body.startsAt }), { status: 201 })
  }),

  // Bez cookie-ja nema sesije.
  http.post('*/api/auth/refresh', () =>
    problem(401, 'invalid-refresh-token', 'Sesija je istekla', 'Prijavite se ponovo.'),
  ),

  http.post('*/api/auth/login', async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string }
    if (body.email === 'klijent@barberbook.local' && body.password === 'Klijent123!') {
      return HttpResponse.json(clientAuthFixture)
    }
    return problem(
      401,
      'invalid-credentials',
      'Pogrešan email ili lozinka',
      'Proverite podatke i pokušajte ponovo.',
    )
  }),

  http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })),
]
