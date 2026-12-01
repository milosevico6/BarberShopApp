import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { ApiError, refreshSession } from '@/lib/http'

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Ne ponavljamo 4xx (validacija, 401, 404) — samo mrežne i serverske greške.
        retry: (failureCount, error) =>
          failureCount < 2 &&
          !(error instanceof ApiError && error.status >= 400 && error.status < 500),
        refetchOnWindowFocus: false,
      },
    },
  })
}

/** Na prvom učitavanju pokušava da obnovi sesiju iz refresh cookie-ja. */
function SessionBootstrap() {
  useEffect(() => {
    void refreshSession()
  }, [])
  return null
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient)

  return (
    <QueryClientProvider client={queryClient}>
      <SessionBootstrap />
      {children}
    </QueryClientProvider>
  )
}
