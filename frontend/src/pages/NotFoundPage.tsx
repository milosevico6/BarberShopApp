import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="grid max-w-xl gap-4">
      <h1 className="text-6xl font-extrabold">Strana ne postoji</h1>
      <p className="text-lg text-ink-muted">
        Adresa je možda pogrešno uneta ili je strana uklonjena.
      </p>
      <Button variant="secondary" asChild className="w-fit">
        <Link to="/">Nazad na početnu</Link>
      </Button>
    </div>
  )
}
