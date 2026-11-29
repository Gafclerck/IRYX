import { Circle, Clock, AlertCircle, CheckCircle2 } from 'lucide-react'
import type { CaseStatus } from '../../../api/cases-types'
import {
  CASE_STATUS_LABELS,
  CASE_STATUS_UPPERCASE_LABELS,
  CASE_STATUS_UNDEFINED_LABEL,
} from '../../../api/cases-types'
import { cn } from '../../../lib/cn'

export interface CasesStatusBadgeProps {
  readonly status?: CaseStatus | string | null
  readonly uppercase?: boolean
}

const statusConfig: Record<
  CaseStatus,
  {
    label: string
    uppercaseLabel: string
    icon: typeof Circle
    iconClass: string
    borderClass: string
    description: string
  }
> = {
  open: {
    label: CASE_STATUS_LABELS.open,
    uppercaseLabel: CASE_STATUS_UPPERCASE_LABELS.open,
    icon: Circle,
    iconClass: 'text-primary-text',
    borderClass: 'border-primary-text/50',
    description: 'Dossier ouvert',
  },
  in_progress: {
    label: CASE_STATUS_LABELS.in_progress,
    uppercaseLabel: CASE_STATUS_UPPERCASE_LABELS.in_progress,
    icon: Clock,
    iconClass: 'text-primary-text',
    borderClass: 'border-primary-text/50',
    description: 'Investigation en cours',
  },
  review: {
    label: CASE_STATUS_LABELS.review,
    uppercaseLabel: CASE_STATUS_UPPERCASE_LABELS.review,
    icon: AlertCircle,
    iconClass: 'text-warning',
    borderClass: 'border-warning/60',
    description: 'En cours de revue et arbitrage',
  },
  closed: {
    label: CASE_STATUS_LABELS.closed,
    uppercaseLabel: CASE_STATUS_UPPERCASE_LABELS.closed,
    icon: CheckCircle2,
    iconClass: 'text-success',
    borderClass: 'border-success/60',
    description: 'Dossier clôturé',
  },
}

export function CasesStatusBadge({ status, uppercase = false }: CasesStatusBadgeProps) {
  if (!status || !(status in statusConfig)) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-sm border border-subtle bg-canvas px-2 py-0.5 text-small font-semibold text-secondary"
        data-testid="case-status-undefined"
        aria-label="Statut non défini"
      >
        <Circle className="h-3 w-3 text-secondary" strokeWidth={1.5} aria-hidden="true" />
        <span>{CASE_STATUS_UNDEFINED_LABEL}</span>
      </span>
    )
  }

  const validStatus = status as CaseStatus
  const config = statusConfig[validStatus]
  const Icon = config.icon
  const label = uppercase ? config.uppercaseLabel : config.label

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border bg-canvas px-2 py-0.5 text-small font-semibold text-primary',
        config.borderClass,
      )}
      data-testid={`case-status-${validStatus}`}
      aria-label={config.description}
    >
      <Icon
        className={cn('h-3 w-3 shrink-0', config.iconClass)}
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  )
}
