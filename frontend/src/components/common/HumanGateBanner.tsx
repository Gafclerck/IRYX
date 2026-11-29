import type { ReactNode } from 'react'
import { UserCheck } from 'lucide-react'
import { cn } from '../../lib/cn'

export type HumanGateId = 'H1' | 'H2' | 'H3'

export interface HumanGateBannerProps {
  readonly gate: HumanGateId
  readonly title: string
  readonly description: string
  readonly statusLabel?: string
  readonly actions?: ReactNode
  readonly className?: string
  readonly 'data-testid'?: string
}

/**
 * Bandeau de porte humaine inviolable (H1, H2, H3).
 * Utilise exclusivement `--irix-color-warning` (validation humaine requise), jamais `--irix-color-agent`.
 */
export function HumanGateBanner({
  gate,
  title,
  description,
  statusLabel = 'VALIDATION HUMAINE REQUISE',
  actions,
  className,
  'data-testid': testId,
}: HumanGateBannerProps) {
  return (
    <section
      aria-label={`Porte humaine ${gate}`}
      data-testid={testId ?? `human-gate-banner-${gate.toLowerCase()}`}
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-warning/60 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <UserCheck
          className="mt-0.5 h-5 w-5 shrink-0 text-warning"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-sm border border-warning/60 bg-canvas px-2 py-0.5 text-small font-semibold uppercase tracking-wide text-warning">
              Porte {gate} — {statusLabel}
            </span>
          </div>
          <h3 className="font-display text-h3 text-primary">{title}</h3>
          <p className="text-body text-secondary">{description}</p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </section>
  )
}
