import { ChevronLeft, ChevronRight, Eye, Filter, RotateCcw, Search } from 'lucide-react'
import { Sha256Hash } from '../../../components/common/Sha256Hash'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { AUDIT_PAGE_SIZE } from '../constants'
import type { AuditEventOut, AuditFilters } from '../types'
import { AuditFilterEmptyState } from './AuditStateViews'

export interface AuditTableProps {
  readonly events: readonly AuditEventOut[]
  readonly totalBlockEvents: number
  readonly availableActions: readonly string[]
  readonly filters: AuditFilters
  readonly page: number
  readonly offset: number
  readonly totalItems: number
  readonly hasMore: boolean
  readonly isFetching?: boolean
  readonly onSearchChange: (search: string) => void
  readonly onActionChange: (action: string) => void
  readonly onResetFilters: () => void
  readonly onPreviousPage: () => void
  readonly onNextPage: () => void
  readonly onInspect: (event: AuditEventOut, triggerElement: HTMLButtonElement | null) => void
}

/**
 * Tableau chronologique immuable des événements d'audit (Story 15.1).
 * Lecture seule stricte : aucune action d'édition ou de suppression.
 */
export function AuditTable({
  events,
  totalBlockEvents,
  availableActions,
  filters,
  page,
  offset,
  totalItems,
  hasMore,
  isFetching = false,
  onSearchChange,
  onActionChange,
  onResetFilters,
  onPreviousPage,
  onNextPage,
  onInspect,
}: AuditTableProps) {
  const hasActiveFilter = Boolean(filters.search.trim() || filters.action.trim())
  const rangeStart = totalBlockEvents === 0 ? 0 : offset + 1
  const rangeEnd = offset + totalBlockEvents

  return (
    <div className="space-y-4" data-testid="audit-table-section">
      <div
        className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-4 lg:flex-row lg:items-end lg:justify-between"
        data-testid="audit-filters"
      >
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-small font-semibold text-secondary">
            <span className="flex items-center gap-1.5">
              <Search
                className="h-3.5 w-3.5 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Rechercher dans le bloc courant
            </span>
            <Input
              type="search"
              value={filters.search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Action, acteur, cible ou empreinte..."
              data-testid="audit-search-input"
            />
          </label>

          <label className="space-y-1.5 text-small font-semibold text-secondary">
            <span className="flex items-center gap-1.5">
              <Filter
                className="h-3.5 w-3.5 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Filtrer par action
            </span>
            <select
              value={filters.action}
              onChange={(event) => onActionChange(event.target.value)}
              aria-label="Filtrer par action"
              data-testid="audit-action-select"
              className="flex h-9 w-full rounded-md border border-control bg-surface px-3 py-1.5 text-body text-primary transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <option value="">Toutes les actions ({totalBlockEvents})</option>
              {availableActions.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasActiveFilter && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onResetFilters}
              data-testid="audit-reset-filters-btn"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              Réinitialiser
            </Button>
          )}
          <span className="text-small text-secondary" data-testid="audit-block-summary">
            Bloc {page} · {rangeStart}–{rangeEnd} sur {totalItems} (max {AUDIT_PAGE_SIZE}/page)
          </span>
        </div>
      </div>

      {events.length === 0 ? (
        <AuditFilterEmptyState onReset={onResetFilters} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-subtle bg-surface">
          <table className="w-full border-collapse text-left text-body" data-testid="audit-table">
            <thead>
              <tr className="border-b border-subtle bg-raised/60 text-small font-semibold uppercase tracking-wide text-secondary">
                <th scope="col" className="px-4 py-3">
                  Horodatage UTC
                </th>
                <th scope="col" className="px-4 py-3">
                  Action
                </th>
                <th scope="col" className="px-4 py-3">
                  Acteur
                </th>
                <th scope="col" className="px-4 py-3">
                  Cible
                </th>
                <th scope="col" className="px-4 py-3">
                  Empreinte payload
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Inspection
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {events.map((event) => (
                <tr
                  key={event.id}
                  data-testid={`audit-row-${event.id}`}
                  className="transition-colors duration-fast hover:bg-raised/40"
                >
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    <UtcTimestamp
                      value={event.created_at}
                      showSeconds
                      data-testid={`audit-timestamp-${event.id}`}
                    />
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <Badge variant="outline" className="font-mono text-mono">
                      {event.action}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 align-middle text-primary">
                    <span
                      className="break-all font-mono text-mono"
                      data-testid={`audit-actor-${event.id}`}
                    >
                      {event.actor_id ?? 'Système'}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-small font-semibold text-primary">
                        {event.target_type}
                      </span>
                      <span className="font-mono text-mono text-secondary">{event.target_id}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <Sha256Hash
                      hash={event.payload_hash}
                      truncate
                      copyButtonTestId={`audit-copy-hash-${event.id}`}
                      data-testid={`audit-hash-${event.id}`}
                    />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right align-middle">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={(clickEvent) => onInspect(event, clickEvent.currentTarget)}
                      data-testid={`audit-inspect-${event.id}`}
                    >
                      <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      Inspecter
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-subtle bg-surface px-4 py-3"
        data-testid="audit-pagination"
      >
        <span className="text-small text-secondary" data-testid="audit-pagination-info">
          Page {page} · offset {offset} · {events.length} événement(s) affiché(s)
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onPreviousPage}
            disabled={page <= 1 || isFetching}
            data-testid="audit-prev-page"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Précédent
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onNextPage}
            disabled={!hasMore || isFetching}
            data-testid="audit-next-page"
          >
            Suivant
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}
