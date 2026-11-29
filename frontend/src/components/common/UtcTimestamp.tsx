import { cn } from '../../lib/cn'
import { formatUtcTimestampDisplay } from '../../lib/formatters'

export interface UtcTimestampProps {
  readonly value?: string | null
  readonly showSeconds?: boolean
  readonly fallback?: string
  readonly className?: string
  readonly 'data-testid'?: string
}

export function UtcTimestamp({
  value,
  showSeconds = false,
  fallback = '—',
  className,
  'data-testid': testId,
}: UtcTimestampProps) {
  const formatted = formatUtcTimestampDisplay(value, showSeconds, fallback)

  return (
    <time
      dateTime={value ?? undefined}
      data-testid={testId}
      className={cn('font-mono text-mono whitespace-nowrap text-secondary', className)}
    >
      {formatted}
    </time>
  )
}
