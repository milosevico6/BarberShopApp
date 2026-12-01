import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { useRegister } from '@/features/auth/api'
import { registerSchema, type RegisterValues } from '@/features/auth/schemas'
import { applyServerErrors } from '@/features/auth/serverErrors'
import { homeForRole, safeNextPath, useAuthStore } from '@/features/auth/store'
import { ApiError } from '@/lib/http'
import { AuthLayout } from './AuthLayout'

const FIELDS = ['firstName', 'lastName', 'email', 'phone', 'password'] as const

export function RegisterPage() {
  const user = useAuthStore((s) => s.user)
  const [searchParams] = useSearchParams()
  const next = safeNextPath(searchParams.get('next'))
  const navigate = useNavigate()
  const registerUser = useRegister()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) })

  if (user && !registerUser.isPending) {
    return <Navigate to={next ?? homeForRole(user.role)} replace />
  }

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    registerUser.mutate(values, {
      onSuccess: (data) => navigate(next ?? homeForRole(data.user.role), { replace: true }),
      onError: (error) => {
        if (error instanceof ApiError && error.code === 'email-taken') {
          setError('email', { type: 'server', message: 'Nalog sa ovom email adresom već postoji.' })
          return
        }
        setFormError(applyServerErrors(error, setError, FIELDS))
      },
    })
  })

  const loginLink = next ? `/prijava?next=${encodeURIComponent(next)}` : '/prijava'

  return (
    <AuthLayout
      title="Novi nalog"
      intro="Nalog vam treba da biste zakazali termin. Telefon koristimo samo ako moramo da vas obavestimo o promeni termina."
      footer={
        <>
          Već imate nalog?{' '}
          <Link to={loginLink} className="font-medium text-accent hover:underline">
            Prijavite se
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        {formError && <Alert>{formError}</Alert>}

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Ime"
            autoComplete="given-name"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <FormField
            label="Prezime"
            autoComplete="family-name"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          label="Telefon"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="+381 64 123 4567"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <FormField
          label="Lozinka"
          type="password"
          autoComplete="new-password"
          hint="Najmanje 8 karaktera, bar jedno slovo i jedna cifra."
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" disabled={registerUser.isPending} className="mt-1">
          {registerUser.isPending ? 'Pravljenje naloga…' : 'Napravite nalog'}
        </Button>
      </form>
    </AuthLayout>
  )
}
