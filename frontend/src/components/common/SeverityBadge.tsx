import { AlertCircle, AlertOctagon, AlertTriangle, HelpCircle, Info } from 'lucide-react'
import { cn } from '../../lib/cn'

export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low'

export interface SeverityBadgeProps {
  readonly severity?: string | null
  readonly className?: string
  readonly 'data-testid'?: string
}

interface SeverityConfig {
  readonly label: string
  readonly containerClass: string
  readonly iconClass: string
  readonly Icon: typeof AlertOctagon
}

const SEVERITY_MAP: Record<SeverityLevel, SeverityConfig> = {
  critical: {
    label: 'CRITIQUE',
    // Matrice de contraste 4.3 : jamais critical en texte courant sur surface/raised ;
    // fond canvas + bordure critical + libellé text-primary.
    containerClass: 'border-critical bg-canvas text-primary',
    iconClass: 'text-critical',
    Icon: AlertOctagon,
  },
  high: {
    label: 'ÉLEVÉE',
    containerClass: 'border-warning/70 bg-canvas text-primary',
    iconClass: 'text-warning',
    Icon: AlertTriangle,
  },
  medium: {
    label: 'MOYENNE',
    containerClass: 'border-warning/40 bg-canvas text-primary',
    iconClass: 'text-warning',
    Icon: AlertCircle,
  },
  low: {
    label: 'FAIBLE',
    containerClass: 'border-subtle bg-canvas text-primary',
    iconClass: 'text-secondary',
    Icon: Info,
  },
}

/**
 * Badge de gravité conforme à la matrice WCAG 2.1 AA (section 4.3) et R-C6 (daltonisme) :
 * double signalement systématique icône de forme distincte + libellé en majuscules.
 */
export function SeverityBadge({ severity, className, 'data-testid': testId }: SeverityBadgeProps) {
  const normalized = severity?.toLowerCase().trim() ?? ''
  const config = normalized in SEVERITY_MAP ? SEVERITY_MAP[normalized as SeverityLevel] : undefined

  if (!config) {
    const unknownLabel = severity ? `ÉTAT INCONNU (${severity})` : 'NON DÉFINIE'
    return (
      <span
        data-testid={testId}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-sm border border-subtle bg-canvas px-2 py-0.5 text-small font-semibold uppercase tracking-wide text-primary',
          className,
        )}
      >
        <HelpCircle
          className="h-3.5 w-3.5 shrink-0 text-secondary"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <span>{unknownLabel}</span>
      </span>
    )
  }

  const { Icon, label, containerClass, iconClass } = config

  return (
    <span
      data-testid={testId}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-small font-semibold uppercase tracking-wide',
        containerClass,
        className,
      )}
    >
      <Icon
        className={cn('h-3.5 w-3.5 shrink-0', iconClass)}
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  )
}
