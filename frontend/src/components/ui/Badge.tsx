import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'agent'
  | 'highlight'
  | 'critical'
  | 'warning'
  | 'success'
  | 'outline'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  readonly variant?: BadgeVariant
}

/**
 * Conforme à la matrice de contraste V1 (section 4.3) :
 * - `critical` utilise un fond sombre (`bg-canvas`) + bordure `critical` + libellé `text-primary`.
 * - `agent` (`--irix-color-agent`) reste réservé exclusivement aux éléments produits par un agent IA.
 */
const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  default: 'border-subtle bg-raised text-primary',
  primary: 'border-primary-text/50 bg-canvas text-primary-text',
  agent: 'border-agent/60 bg-canvas text-agent',
  highlight: 'border-highlight/60 bg-canvas text-highlight',
  critical: 'border-critical bg-canvas text-primary',
  warning: 'border-warning/60 bg-canvas text-warning',
  success: 'border-success/60 bg-canvas text-success',
  outline: 'border-control bg-surface text-primary',
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-small font-semibold leading-none',
        BADGE_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  )
}
