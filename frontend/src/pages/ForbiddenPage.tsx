import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function ForbiddenPage() {
  return (
    <div className="grid max-w-xl gap-4">
      <h1 className="text-6xl font-extrabold">Nemate pristup</h1>
      <p className="text-lg text-ink-muted">
        Ova strana je dostupna samo drugoj vrsti naloga. Ako mislite da je ovo greška, obratite se
        salonu.
      </p>
      <Button variant="secondary" asChild className="w-fit">
        <Link to="/">Nazad na početnu</Link>
      </Button>
    </div>
  )
}
