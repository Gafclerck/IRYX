import { Moon, Sun } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { cn } from '../../lib/cn'
import { useTheme } from './ThemeContext'

export interface ThemeToggleProps {
  readonly className?: string
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const label = isDark ? 'Passer en mode clair' : 'Passer en mode sombre'

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      className={cn('text-primary hover:text-primary-text', className)}
    >
      {isDark ? (
        <Sun className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
      )}
    </Button>
  )
}
