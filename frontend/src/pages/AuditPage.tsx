import { useCallback, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { RefreshCw, ScrollText } from 'lucide-react'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import {
  AuditDetailDrawer,
  AuditEmptyState,
  AuditErrorState,
  AuditForbiddenState,
  AuditLoadingState,
  AuditTable,
  AUDIT_PAGE_STEP_LABEL,
  AUDIT_PAGE_TITLE,
  AUDIT_READONLY_NOTICE,
  useAuditTrail,
  type AuditEventOut,
} from '../features/audit'

/**
 * Consultation paginée et filtrée de la piste d'audit immuable RBAC (Story 15.1).
 * Route : /cases/:caseId/audit (dans CaseShellLayout).
 */
export function AuditPage() {
  const { caseId } = useParams<{ caseId: string }>()
  const shell = useCaseShellContext()
  const safeCaseId = shell?.caseId ?? caseId ?? ''
  const standaloneDetail = useCaseDetail(safeCaseId, { enabled: !shell })
  const caseError = shell ? null : standaloneDetail.error

  const [selectedEvent, setSelectedEvent] = useState<AuditEventOut | null>(null)
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null)

  const audit = useAuditTrail({
    caseId: safeCaseId,
    enabled: Boolean(safeCaseId) && caseError?.status !== 403,
  })

  const isForbidden = caseError?.status === 403 || audit.state === 'forbidden'

  const handleInspect = useCallback(
    (event: AuditEventOut, triggerElement: HTMLButtonElement | null) => {
      lastTriggerRef.current = triggerElement
      setSelectedEvent(event)
    },
    [],
  )

  const handleCloseDrawer = useCallback(() => {
    setSelectedEvent(null)
  }, [])

  const handleRestoreFocus = useCallback(() => {
    lastTriggerRef.current?.focus()
  }, [])

  return (
    <div className="mx-auto max-w-6xl space-y-6" data-testid="audit-page">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
        <div>
          <span className="inline-block text-small font-semibold uppercase tracking-wider text-secondary">
            {AUDIT_PAGE_STEP_LABEL}
          </span>
          <h1 className="flex items-center gap-2 font-display text-h1 text-primary">
            <ScrollText
              className="h-6 w-6 text-primary-text"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{AUDIT_PAGE_TITLE}</span>
          </h1>
          <p className="mt-1 text-small text-secondary">{AUDIT_READONLY_NOTICE}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" data-testid="audit-readonly-badge">
            Lecture seule · Immuable
          </Badge>
          {!isForbidden && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={audit.refetch}
              disabled={audit.isFetching}
              data-testid="audit-refresh-btn"
            >
              <RefreshCw
                className={audit.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Actualiser
            </Button>
          )}
        </div>
      </div>

      {isForbidden ? (
        <AuditForbiddenState />
      ) : audit.state === 'loading' ? (
        <AuditLoadingState />
      ) : audit.state === 'error' ? (
        <AuditErrorState message={audit.errorMessage} onRetry={audit.refetch} />
      ) : audit.state === 'empty' ? (
        <AuditEmptyState />
      ) : (
        <AuditTable
          events={audit.filteredEvents}
          totalBlockEvents={audit.events.length}
          availableActions={audit.availableActions}
          filters={audit.filters}
          page={audit.page}
          offset={audit.offset}
          totalItems={audit.totalItems}
          hasMore={audit.hasMore}
          isFetching={audit.isFetching}
          onSearchChange={audit.setSearchFilter}
          onActionChange={audit.setActionFilter}
          onResetFilters={audit.resetFilters}
          onPreviousPage={audit.goToPreviousPage}
          onNextPage={audit.goToNextPage}
          onInspect={handleInspect}
        />
      )}

      {!isForbidden && (
        <AuditDetailDrawer
          event={selectedEvent}
          isOpen={Boolean(selectedEvent)}
          onClose={handleCloseDrawer}
          onRestoreFocus={handleRestoreFocus}
        />
      )}
    </div>
  )
}
