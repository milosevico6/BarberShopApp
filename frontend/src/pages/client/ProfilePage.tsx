import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { PageHeader } from '@/components/ui/states'
import { useUpdateProfile } from '@/features/auth/api'
import { profileSchema, type ProfileValues } from '@/features/auth/schemas'
import { applyServerErrors } from '@/features/auth/serverErrors'
import { useAuthStore } from '@/features/auth/store'
import { toast } from '@/lib/toast'

export function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const update = useUpdateProfile()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      phone: user?.phone ?? '',
    },
  })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    update.mutate(values, {
      onSuccess: (saved) => {
        reset({ firstName: saved.firstName, lastName: saved.lastName, phone: saved.phone })
        toast('Profil je sačuvan.')
      },
      onError: (error) =>
        setFormError(applyServerErrors(error, setError, ['firstName', 'lastName', 'phone'])),
    })
  })

  return (
    <div className="grid max-w-md gap-8">
      <PageHeader
        title="Profil"
        intro="Salon koristi ove podatke da Vas kontaktira u vezi sa terminom."
      />

      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        {formError && <Alert>{formError}</Alert>}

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
        <FormField
          label="Telefon"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <FormField
          label="Email"
          type="email"
          value={user?.email ?? ''}
          readOnly
          hint="Email se koristi za prijavu i ne može se menjati."
        />

        <Button type="submit" disabled={update.isPending || !isDirty} className="mt-1 w-fit">
          {update.isPending ? 'Čuvanje…' : 'Sačuvajte izmene'}
        </Button>
      </form>
    </div>
  )
}
