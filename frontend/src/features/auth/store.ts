import { create } from 'zustand'
import type { AuthResponse, Role, User } from './types'

/**
 * unknown       — još proveravamo refresh cookie (prvo učitavanje)
 * authenticated — imamo access token u memoriji
 * anonymous     — nismo prijavljeni
 */
export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous'

type AuthState = {
  status: AuthStatus
  /** Samo u memoriji — nikad u localStorage. */
  accessToken: string | null
  user: User | null
  setSession: (response: AuthResponse) => void
  clearSession: () => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  status: 'unknown',
  accessToken: null,
  user: null,
  setSession: ({ accessToken, user }) => set({ status: 'authenticated', accessToken, user }),
  clearSession: () => set({ status: 'anonymous', accessToken: null, user: null }),
}))

/** Početna strana posle prijave, po ulozi. */
export function homeForRole(role: Role): string {
  switch (role) {
    case 'Admin':
      return '/admin/termini'
    case 'Barber':
      return '/raspored'
    case 'Client':
      return '/moji-termini'
  }
}

/** Dozvoljava samo interne putanje u ?next= (zaštita od open redirect-a). */
export function safeNextPath(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return null
  return next
}
