import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '@/lib/http'

/**
 * Upisuje greške sa servera u polja forme. Vraća poruku za vrh forme
 * (greške koje ne pripadaju nijednom polju), ili null.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError)) return 'Došlo je do neočekivane greške. Pokušajte ponovo.'

  let assigned = false
  for (const [key, messages] of Object.entries(error.fieldErrors)) {
    const field = fields.find((f) => f === key)
    if (field && messages[0]) {
      setError(field, { type: 'server', message: messages[0] })
      assigned = true
    }
  }

  if (assigned) return null
  return error.detail ? `${error.title}. ${error.detail}` : error.title
}
