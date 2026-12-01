import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/store'
import { clientAuthFixture } from '@/mocks/data'
import { server } from '@/mocks/server'
import { api, ApiError } from './http'

describe('api', () => {
  it('parses ProblemDetails into ApiError with code and field errors', async () => {
    server.use(
      http.post('*/api/auth/register', () =>
        HttpResponse.json(
          {
            type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
            title: 'Podaci nisu ispravni',
            status: 400,
            errors: { email: ['Email adresa nije ispravna.'] },
          },
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    )

    const error = await api('/api/auth/register', { method: 'POST', body: {} }).catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      code: '',
      title: 'Podaci nisu ispravni',
      fieldErrors: { email: ['Email adresa nije ispravna.'] },
    })
  })

  it('refreshes once for parallel 401s and retries every request with the new token', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'expired',
      user: clientAuthFixture.user,
    })
    let refreshCalls = 0

    server.use(
      http.post('*/api/auth/refresh', () => {
        refreshCalls++
        return HttpResponse.json({ ...clientAuthFixture, accessToken: 'fresh' })
      }),
      http.get('*/api/protected/:id', ({ request, params }) =>
        request.headers.get('Authorization') === 'Bearer fresh'
          ? HttpResponse.json({ id: params.id })
          : new HttpResponse(null, { status: 401 }),
      ),
    )

    const results = await Promise.all([
      api<{ id: string }>('/api/protected/1'),
      api<{ id: string }>('/api/protected/2'),
      api<{ id: string }>('/api/protected/3'),
    ])

    expect(results.map((r) => r.id)).toEqual(['1', '2', '3'])
    expect(refreshCalls).toBe(1)
    expect(useAuthStore.getState().accessToken).toBe('fresh')
  })

  it('clears the session when refresh fails', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'expired',
      user: clientAuthFixture.user,
    })
    server.use(http.get('*/api/protected', () => new HttpResponse(null, { status: 401 })))

    await expect(api('/api/protected')).rejects.toMatchObject({ status: 401 })
    expect(useAuthStore.getState()).toMatchObject({
      status: 'anonymous',
      accessToken: null,
      user: null,
    })
  })

  it('does not try to refresh on a failed login', async () => {
    let refreshCalls = 0
    server.use(
      http.post('*/api/auth/refresh', () => {
        refreshCalls++
        return new HttpResponse(null, { status: 401 })
      }),
    )
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'some',
      user: clientAuthFixture.user,
    })

    await expect(
      api('/api/auth/login', {
        method: 'POST',
        body: { email: 'x@y.z', password: 'bad' },
        skipAuthRefresh: true,
      }),
    ).rejects.toMatchObject({ code: 'invalid-credentials' })
    expect(refreshCalls).toBe(0)
  })
})
