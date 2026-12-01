export type Role = 'Client' | 'Barber' | 'Admin'

export type User = {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  role: Role
}

export type AuthResponse = {
  accessToken: string
  expiresAt: string
  user: User
}

export type LoginRequest = { email: string; password: string }

export type RegisterRequest = {
  firstName: string
  lastName: string
  email: string
  phone: string
  password: string
}
