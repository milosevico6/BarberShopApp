import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { useLogin } from '@/features/auth/api'
import { loginSchema, type LoginValues } from '@/features/auth/schemas'
import { applyServerErrors } from '@/features/auth/serverErrors'
import { homeForRole, safeNextPath, useAuthStore } from '@/features/auth/store'
import { AuthLayout } from './AuthLayout'

export function LoginPage() {
  const user = useAuthStore((s) => s.user)
  const [searchParams] = useSearchParams()
  const next = safeNextPath(searchParams.get('next'))
  const navigate = useNavigate()
  const login = useLogin()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })

  if (user && !login.isPending) return <Navigate to={next ?? homeForRole(user.role)} replace />

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    login.mutate(values, {
      onSuccess: (data) => navigate(next ?? homeForRole(data.user.role), { replace: true }),
      onError: (error) => setFormError(applyServerErrors(error, setError, ['email', 'password'])),
    })
  })

  const registerLink = next ? `/registracija?next=${encodeURIComponent(next)}` : '/registracija'

  return (
    <AuthLayout
      title="Prijava"
      intro="Prijavite se da biste zakazali termin i pratili svoje rezervacije."
      footer={
        <>
          Nemate nalog?{' '}
          <Link to={registerLink} className="font-medium text-accent hover:underline">
            Napravite nalog
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        {formError && <Alert>{formError}</Alert>}

        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          label="Lozinka"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" disabled={login.isPending} className="mt-1">
          {login.isPending ? 'Prijavljivanje…' : 'Prijavite se'}
        </Button>
      </form>
    </AuthLayout>
  )
}
