import { useId, type ComponentProps, type ReactNode } from 'react'
import { Input } from './input'
import { Label } from './label'

type FormFieldProps = ComponentProps<typeof Input> & {
  label: string
  error?: string
  hint?: ReactNode
}

/** Labela + polje + pomoćni tekst + greška, povezani za čitače ekrana. */
export function FormField({ label, error, hint, id, ...inputProps }: FormFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...inputProps}
      />
      {hint && !error && (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-leather">
          {error}
        </p>
      )}
    </div>
  )
}
