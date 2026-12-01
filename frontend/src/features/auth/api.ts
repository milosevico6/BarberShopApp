import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/http'
import { useAuthStore } from './store'
import type { AuthResponse, LoginRequest, RegisterRequest } from './types'

export function login(body: LoginRequest) {
  return api<AuthResponse>('/api/auth/login', { method: 'POST', body, skipAuthRefresh: true })
}

export function register(body: RegisterRequest) {
  return api<AuthResponse>('/api/auth/register', { method: 'POST', body, skipAuthRefresh: true })
}

export function logout() {
  return api<void>('/api/auth/logout', { method: 'POST', skipAuthRefresh: true })
}

export function useLogin() {
  return useMutation({
    mutationFn: login,
    onSuccess: (data) => useAuthStore.getState().setSession(data),
  })
}

export function useRegister() {
  return useMutation({
    mutationFn: register,
    onSuccess: (data) => useAuthStore.getState().setSession(data),
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: logout,
    // Odjava lokalno uspeva i ako server nije dostupan.
    onSettled: () => {
      useAuthStore.getState().clearSession()
      queryClient.clear()
    },
  })
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (body: { firstName: string; lastName: string; phone: string }) =>
      api<AuthResponse['user']>('/api/auth/me', { method: 'PUT', body }),
    onSuccess: (user) => useAuthStore.setState({ user }),
  })
}
