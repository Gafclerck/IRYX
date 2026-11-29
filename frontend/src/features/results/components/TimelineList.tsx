import { ChevronLeft, ChevronRight, GitCompareArrows, MousePointerClick } from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { SOURCE_PANEL_OPEN_NOTE, TIMELINE_PAGE_SIZE } from '../constants'
import type { TimelineEntry } from '../types'

export interface TimelineListProps {
  readonly entries: readonly TimelineEntry[]
  readonly page: number
  readonly hasMore: boolean
  readonly isFetching: boolean
  readonly onNext: () => void
  readonly onPrevious: () => void
  readonly onOpenSource: (entry: TimelineEntry, origin: HTMLElement) => void
}

/**
 * Liste UTC de la chronologie (Story 14.1, DP-01).
 * Un seul bloc de 100 événements est rendu à la fois.
 */
export function TimelineList({
  entries,
  page,
  hasMore,
  isFetching,
  onNext,
  onPrevious,
  onOpenSource,
}: TimelineListProps) {
  return (
    <section
      className="space-y-4"
      aria-label="Événements chronologiques"
      data-testid="timeline-list"
    >
      <ol className="space-y-3" data-testid="timeline-entries">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="grid gap-3 rounded-lg border border-subtle bg-surface p-4 transition-colors duration-fast hover:bg-raised md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
            data-testid="timeline-event-row"
          >
            <div className="space-y-1.5">
              <time
                dateTime={entry.sortKey}
                className="block font-mono text-mono text-secondary"
                data-testid="timeline-event-date"
              >
                {entry.timestampLabel}
              </time>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{entry.toolName}</Badge>
                {entry.isCorrelated && (
                  <Badge variant="primary" data-testid="timeline-correlated-badge">
                    <GitCompareArrows className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                    <span>Corrélé</span>
                  </Badge>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={(event) => onOpenSource(entry, event.currentTarget)}
                title="Ouvrir le panneau d’inspection de la source"
                className="block w-full rounded-sm text-left text-body font-semibold text-primary transition-colors duration-fast hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                data-testid="timeline-event-open"
              >
                <span data-testid="timeline-event-summary">{entry.summaryLabel}</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={(event) => onOpenSource(entry, event.currentTarget)}
                  title="Ouvrir le panneau d’inspection de la source"
                  className="inline-flex max-w-full items-center gap-2 rounded-full border border-control bg-canvas px-3 py-1 font-mono text-small text-primary transition-colors duration-fast hover:border-primary-text hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                  data-testid="timeline-source-chip"
                >
                  <span className="truncate" data-testid="timeline-source-label">
                    {entry.sourceLabel}
                  </span>
                </button>
                {entry.findings.length > 0 && (
                  <Badge variant="agent" data-testid="timeline-findings-badge">
                    {entry.findings.length} constat{entry.findings.length > 1 ? 's' : ''}
                  </Badge>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div
        className="flex items-center gap-2 rounded-lg border border-subtle bg-surface p-3 text-small text-secondary"
        role="status"
        data-testid="source-panel-placeholder"
      >
        <MousePointerClick
          className="h-4 w-4 shrink-0 text-primary-text"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <span>{SOURCE_PANEL_OPEN_NOTE}</span>
      </div>

      <nav
        className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-4"
        aria-label="Pagination serveur de la chronologie"
        data-testid="timeline-pagination"
      >
        <p className="font-mono text-small text-secondary" data-testid="timeline-page-label">
          Bloc {page} — {TIMELINE_PAGE_SIZE} événements maximum par bloc (DP-01)
        </p>
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPrevious}
            disabled={page <= 1 || isFetching}
            data-testid="timeline-previous-block"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Bloc précédent</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onNext}
            disabled={!hasMore || isFetching}
            data-testid="timeline-next-block"
          >
            <span>Charger les 100 suivants</span>
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </Button>
        </div>
      </nav>
    </section>
  )
}
