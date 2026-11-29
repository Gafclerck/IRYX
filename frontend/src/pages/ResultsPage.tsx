import { useCallback, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Clock, GitCompareArrows, Lightbulb, LoaderCircle } from 'lucide-react'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { Badge } from '../components/ui/Badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/Tabs'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import { useResultsStatus, useTimeline } from '../features/results'
import {
  CorrelationsArtifactsTab,
  HypothesesTab,
  SourceDetailDrawer,
  TimelineEmptyState,
  TimelineErrorState,
  TimelineFiltersBar,
  TimelineForbiddenState,
  TimelineList,
  TimelineLoadingSkeleton,
  TimelinePartialBanner,
  TimelineUnknownState,
} from '../features/results/components'
import type { ResultsTabId, TimelineEntry } from '../features/results/types'

/**
 * Exploration des résultats en 3 onglets & tiroir Sheet (Story 14.1).
 * Route : /cases/:caseId/results (dans CaseShellLayout).
 *
 * - Onglet Chronologie : GET /api/v1/cases/{case_id}/timeline (blocs de 100 DP-01, filtres UTC préservés).
 * - Onglet Corrélations & Artefacts : GET .../timeline/correlations + GET .../tool-executions.
 * - Onglet Hypothèses : GET .../findings en lecture seule avant arbitrage H2.
 * - Tiroir SourceDetailDrawer sur Radix Sheet (DP-04 500 lignes / 64 Ko, restauration du focus).
 */
export function ResultsPage() {
  const { caseId } = useParams<{ caseId: string }>()
  const shell = useCaseShellContext()
  const safeCaseId = shell?.caseId ?? caseId ?? ''
  const [activeTab, setActiveTab] = useState<ResultsTabId>('timeline')
  const [selectedSource, setSelectedSource] = useState<TimelineEntry | null>(null)
  const sourceOriginRef = useRef<HTMLElement | null>(null)

  const standaloneDetail = useCaseDetail(safeCaseId, { enabled: !shell })
  const isCaseLoading = shell ? false : standaloneDetail.isLoading
  const caseError = shell ? null : standaloneDetail.error

  const timeline = useTimeline({ caseId: safeCaseId, enabled: Boolean(safeCaseId) })
  const status = useResultsStatus({ caseId: safeCaseId, enabled: Boolean(safeCaseId) })

  const openSource = useCallback((entry: TimelineEntry, origin: HTMLElement) => {
    sourceOriginRef.current = origin
    setSelectedSource(entry)
  }, [])

  const closeSource = useCallback(() => {
    setSelectedSource(null)
  }, [])

  const restoreSourceFocus = useCallback(() => {
    sourceOriginRef.current?.focus()
    sourceOriginRef.current = null
  }, [])

  const isForbidden = caseError?.status === 403 || timeline.state === 'forbidden'
  const isInitialLoading = isCaseLoading || (timeline.state === 'loading' && !timeline.block)
  const isTransitionLoading = timeline.isFetching && !isInitialLoading

  return (
    <div className="mx-auto max-w-6xl space-y-6" data-testid="results-page">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
        <div>
          <span className="inline-block text-small font-semibold uppercase tracking-wider text-secondary">
            Étape 5 — Exploration des résultats
          </span>
          <h1 className="font-display text-h1 text-primary">Résultats d’investigation</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status.statusLabel && (
            <Badge variant="outline" data-testid="results-status-badge">
              {status.statusLabel}
            </Badge>
          )}
          {timeline.isFetching && (
            <Badge variant="primary" role="status" data-testid="timeline-fetching-badge">
              <LoaderCircle
                className="h-3.5 w-3.5 animate-spin"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>CHARGEMENT DU BLOC</span>
            </Badge>
          )}
        </div>
      </div>

      {!isForbidden && status.isUnknown && status.statusLabel && (
        <TimelineUnknownState statusLabel={status.statusLabel} />
      )}
      {!isForbidden && <TimelinePartialBanner failedPhases={status.failedPhases} />}

      {isForbidden ? (
        <TimelineForbiddenState />
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as ResultsTabId)}
          data-testid="results-tabs"
        >
          <TabsList
            aria-label="Vues des résultats"
            className="w-full flex-wrap justify-start sm:w-auto"
          >
            <TabsTrigger value="timeline" data-testid="results-tab-timeline">
              <Clock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Chronologie</span>
            </TabsTrigger>
            <TabsTrigger value="correlations" data-testid="results-tab-correlations">
              <GitCompareArrows className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Corrélations &amp; Artefacts</span>
            </TabsTrigger>
            <TabsTrigger value="hypotheses" data-testid="results-tab-hypotheses">
              <Lightbulb className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Hypothèses</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="timeline" data-testid="results-panel-timeline">
            <div className="space-y-4">
              <TimelineFiltersBar
                value={timeline.filters}
                disabled={isInitialLoading}
                isFetching={timeline.isFetching}
                onApply={timeline.applyFilters}
                onReset={timeline.resetFilters}
              />

              {isInitialLoading && <TimelineLoadingSkeleton />}
              {isTransitionLoading && (
                <TimelineLoadingSkeleton label="Chargement du bloc de chronologie suivant" />
              )}

              {!isInitialLoading && !isTransitionLoading && timeline.state === 'error' && (
                <TimelineErrorState message={timeline.errorMessage} onRetry={timeline.refetch} />
              )}

              {!isInitialLoading && !isTransitionLoading && timeline.state === 'empty' && (
                <TimelineEmptyState onResetFilters={timeline.resetFilters} />
              )}

              {!isInitialLoading && !isTransitionLoading && timeline.state === 'success' && (
                <TimelineList
                  entries={timeline.entries}
                  page={timeline.page}
                  hasMore={timeline.hasMore}
                  isFetching={timeline.isFetching}
                  onNext={timeline.goToNextBlock}
                  onPrevious={timeline.goToPreviousBlock}
                  onOpenSource={openSource}
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="correlations" data-testid="results-panel-correlations">
            <CorrelationsArtifactsTab
              caseId={safeCaseId}
              enabled={Boolean(safeCaseId && activeTab === 'correlations')}
              onOpenSource={openSource}
            />
          </TabsContent>

          <TabsContent value="hypotheses" data-testid="results-panel-hypotheses">
            <HypothesesTab
              caseId={safeCaseId}
              enabled={Boolean(safeCaseId && activeTab === 'hypotheses')}
            />
          </TabsContent>
        </Tabs>
      )}

      <SourceDetailDrawer
        isOpen={Boolean(selectedSource)}
        caseId={safeCaseId}
        entry={selectedSource}
        onClose={closeSource}
        onRestoreFocus={restoreSourceFocus}
      />
    </div>
  )
}
