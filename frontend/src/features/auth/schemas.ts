import { z } from 'zod'

// Ista pravila kao FluentValidation na backendu (Features/Auth/AuthValidators.cs).

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^\+?[0-9][0-9 /()-]{5,28}$/

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email je obavezan.'),
  password: z.string().min(1, 'Lozinka je obavezna.'),
})

export const registerSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'Ime je obavezno.')
    .max(100, 'Ime može imati najviše 100 karaktera.'),
  lastName: z
    .string()
    .trim()
    .min(1, 'Prezime je obavezno.')
    .max(100, 'Prezime može imati najviše 100 karaktera.'),
  email: z
    .string()
    .trim()
    .min(1, 'Email je obavezan.')
    .max(256, 'Email može imati najviše 256 karaktera.')
    .regex(EMAIL, 'Email adresa nije ispravna.'),
  phone: z
    .string()
    .trim()
    .min(1, 'Telefon je obavezan.')
    .regex(PHONE, 'Telefon nije ispravan (npr. +381 64 123 4567).'),
  password: z
    .string()
    .min(1, 'Lozinka je obavezna.')
    .min(8, 'Lozinka mora imati najmanje 8 karaktera.')
    .max(100, 'Lozinka može imati najviše 100 karaktera.')
    .regex(/[A-Za-z]/, 'Lozinka mora sadržati bar jedno slovo.')
    .regex(/[0-9]/, 'Lozinka mora sadržati bar jednu cifru.'),
})

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>

export const profileSchema = registerSchema.pick({ firstName: true, lastName: true, phone: true })
export type ProfileValues = z.infer<typeof profileSchema>
