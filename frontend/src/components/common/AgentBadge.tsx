import { Bot } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface AgentBadgeProps {
  readonly label?: string
  readonly className?: string
  readonly 'data-testid'?: string
}

/**
 * Marqueur exclusif d'une action ou proposition produite par un agent IA (`--irix-color-agent`).
 * Règle R-C3 / R-I2 : ne jamais utiliser pour une action ou décision humaine.
 */
export function AgentBadge({
  label = 'Agent IA',
  className,
  'data-testid': testId,
}: AgentBadgeProps) {
  return (
    <span
      data-testid={testId}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border border-agent/60 bg-canvas px-2 py-0.5 text-small font-semibold uppercase tracking-wide text-agent',
        className,
      )}
    >
      <Bot className="h-3.5 w-3.5 shrink-0 text-agent" strokeWidth={1.5} aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}
