import { ApiError } from './http'

/** Poruka za korisnika iz bilo koje greške (ProblemDetails title/detail sa backenda). */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const fieldMessage = Object.values(error.fieldErrors)[0]?.[0]
    if (fieldMessage) return fieldMessage
    return error.detail ? `${error.title}. ${error.detail}` : error.title
  }
  return 'Došlo je do neočekivane greške. Pokušajte ponovo.'
}

/** Query string bez praznih vrednosti: qs({ a: 1, b: undefined }) → "?a=1". */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}
