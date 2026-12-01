import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type ThemePreference } from '@/lib/theme'
import { Button } from './ui/button'

const NEXT: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
}

const LABEL: Record<ThemePreference, string> = {
  system: 'Tema: kao na uređaju',
  light: 'Tema: svetla',
  dark: 'Tema: tamna',
}

export function ThemeToggle() {
  const { preference, setPreference } = useTheme()
  const Icon = preference === 'light' ? Sun : preference === 'dark' ? Moon : Monitor

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setPreference(NEXT[preference])}
      aria-label={`${LABEL[preference]}. Promeni temu`}
      title={LABEL[preference]}
    >
      <Icon />
    </Button>
  )
}
