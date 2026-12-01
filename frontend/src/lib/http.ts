import { useAuthStore } from '@/features/auth/store'
import type { AuthResponse } from '@/features/auth/types'

/** Greška sa backenda u ProblemDetails formatu (RFC 9457). */
export class ApiError extends Error {
  readonly status: number
  /** Kod iz "type" URL-a, npr. "email-taken"; prazno ako ga nema. */
  readonly code: string
  readonly title: string
  readonly detail?: string
  /** Validacione greške po polju (camelCase), npr. { email: ['...'] }. */
  readonly fieldErrors: Record<string, string[]>

  constructor(init: {
    status: number
    code?: string
    title: string
    detail?: string
    fieldErrors?: Record<string, string[]>
  }) {
    super(init.detail ?? init.title)
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code ?? ''
    this.title = init.title
    this.detail = init.detail
    this.fieldErrors = init.fieldErrors ?? {}
  }
}

type ProblemDetails = {
  type?: string
  title?: string
  status?: number
  detail?: string
  errors?: Record<string, string[]>
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  /** Za login/register/refresh: 401 je odgovor, ne razlog za osvežavanje sesije. */
  skipAuthRefresh?: boolean
}

const ERROR_TYPE_PREFIX = 'https://barberbook/errors/'

function toUrl(path: string) {
  return new URL(path, window.location.origin)
}

function send(path: string, options: RequestOptions) {
  const headers = new Headers({ Accept: 'application/json' })
  const token = useAuthStore.getState().accessToken
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')

  return fetch(toUrl(path), {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    credentials: 'include',
    signal: options.signal,
  })
}

async function toApiError(response: Response): Promise<ApiError> {
  let problem: ProblemDetails = {}
  if (response.headers.get('content-type')?.includes('json')) {
    try {
      problem = (await response.json()) as ProblemDetails
    } catch {
      // telo nije validan JSON — koristimo podrazumevane poruke
    }
  }

  return new ApiError({
    status: response.status,
    code: problem.type?.startsWith(ERROR_TYPE_PREFIX)
      ? problem.type.slice(ERROR_TYPE_PREFIX.length)
      : '',
    title: problem.title ?? 'Došlo je do greške',
    detail: problem.detail,
    fieldErrors: problem.errors,
  })
}

let refreshInFlight: Promise<boolean> | null = null

/**
 * Osvežava sesiju preko refresh cookie-ja. Svi istovremeni pozivi dele ISTI zahtev,
 * jer backend rotira token — dva paralelna refresh-a bi poništila jedan drugi.
 */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    try {
      const response = await fetch(toUrl('/api/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) {
        useAuthStore.getState().clearSession()
        return false
      }
      useAuthStore.getState().setSession((await response.json()) as AuthResponse)
      return true
    } catch {
      useAuthStore.getState().clearSession()
      return false
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response
  try {
    response = await send(path, options)

    const hadSession = useAuthStore.getState().accessToken !== null
    if (response.status === 401 && hadSession && !options.skipAuthRefresh) {
      if (await refreshSession()) response = await send(path, options)
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError({
      status: 0,
      code: 'network',
      title: 'Server nije dostupan',
      detail: 'Proverite internet vezu i pokušajte ponovo.',
    })
  }

  if (!response.ok) throw await toApiError(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
