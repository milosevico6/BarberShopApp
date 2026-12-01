import type { ReactNode } from 'react'

/** Uska kolona za prijavu i registraciju. */
export function AuthLayout({
  title,
  intro,
  children,
  footer,
}: {
  title: string
  intro: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="mx-auto grid w-full max-w-md gap-8 sm:pt-6">
      <div className="grid gap-2">
        <h1 className="text-6xl font-extrabold">{title}</h1>
        <p className="text-ink-muted">{intro}</p>
      </div>
      {children}
      <p className="border-t border-chrome pt-6 text-[0.9375rem] text-ink-muted">{footer}</p>
    </div>
  )
}
