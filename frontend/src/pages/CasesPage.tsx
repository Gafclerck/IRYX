import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FolderPlus } from 'lucide-react'
import { useCases } from '../features/cases/hooks/useCases'
import { useDebounce } from '../features/cases/hooks/useDebounce'
import { useSessionUser } from '../features/auth/hooks/useSessionUser'
import { useActiveOrganization } from '../components/layout/organization-context'
import {
  SEARCH_DEBOUNCE_DELAY_MS,
  DEFAULT_PAGE_SIZE,
  type CaseSortOption,
  type CaseStatus,
  type CreateCaseResponse,
} from '../api/cases-types'
import {
  Button,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from '../components/ui'
import {
  CasesSearchBar,
  CasesTable,
  CasesPagination,
  CasesEmptyState,
  CasesErrorBanner,
  CasesForbiddenBanner,
  CasesLoadingSkeleton,
  CreateCaseModal,
} from '../features/cases/components'
import { cn } from '../lib/cn'

const STATUS_FILTERS: ReadonlyArray<{
  readonly value: CaseStatus | 'all'
  readonly label: string
}> = [
  { value: 'all', label: 'Tous' },
  { value: 'open', label: 'Ouvert' },
  { value: 'in_progress', label: 'En cours' },
  { value: 'review', label: 'En revue' },
  { value: 'closed', label: 'Clôturé' },
]

const SORT_OPTIONS: ReadonlyArray<{ readonly value: CaseSortOption; readonly label: string }> = [
  { value: 'updated_desc', label: 'Plus récentes' },
  { value: 'created_desc', label: 'Création récente' },
  { value: 'created_asc', label: 'Plus anciennes' },
  { value: 'title_asc', label: 'Titre A–Z' },
  { value: 'evidence_desc', label: 'Preuves décroissantes' },
]

export function CasesPage() {
  const navigate = useNavigate()
  const sessionUser = useSessionUser()
  const { activeOrgId, activeOrgRole } = useActiveOrganization()
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'all'>('all')
  const [sortOption, setSortOption] = useState<CaseSortOption>('updated_desc')
  const [page, setPage] = useState(1)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const prevOrgIdRef = useRef(activeOrgId)

  useEffect(() => {
    if (prevOrgIdRef.current !== activeOrgId) {
      prevOrgIdRef.current = activeOrgId
      setPage(1)
    }
  }, [activeOrgId])

  const debouncedSearch = useDebounce(searchInput, SEARCH_DEBOUNCE_DELAY_MS)

  const handleSearchChange = (value: string) => {
    setSearchInput(value)
    setPage(1)
  }

  const handleStatusChange = (value: CaseStatus | 'all') => {
    setStatusFilter(value)
    setPage(1)
  }

  const handleSortChange = (value: CaseSortOption) => {
    setSortOption(value)
    setPage(1)
  }

  const handleResetFilters = () => {
    setSearchInput('')
    setStatusFilter('all')
    setSortOption('updated_desc')
    setPage(1)
  }

  const { data, isLoading, isError, error, refetch, isFetching } = useCases({
    orgId: activeOrgId,
    page,
    limit: DEFAULT_PAGE_SIZE,
    search: debouncedSearch,
    status: statusFilter,
    sort: sortOption,
  })

  const isForbidden = error?.status === 403
  const isReadOnly = (sessionUser?.role ?? activeOrgRole)?.toLowerCase() === 'viewer'
  const canCreate = !isForbidden && !isReadOnly

  const kpis = useMemo(() => {
    const items = data?.items ?? []
    const total = data?.total ?? items.length
    const openCount = items.filter((item) => item.status === 'open').length
    const inProgressCount = items.filter((item) => item.status === 'in_progress').length
    const reviewOrClosedCount = items.filter(
      (item) => item.status === 'review' || item.status === 'closed',
    ).length
    return { total, openCount, inProgressCount, reviewOrClosedCount }
  }, [data])

  const hasActiveFilters = Boolean(debouncedSearch.trim()) || statusFilter !== 'all'

  const handleCreateSuccess = (createdCase: CreateCaseResponse) => {
    setIsCreateModalOpen(false)
    setPage(1)
    toast({
      title: "Dossier d'investigation créé avec succès.",
      description: createdCase.title,
      variant: 'success',
    })
    navigate(`/cases/${createdCase.id}`)
  }

  return (
    <div
      className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"
      data-testid="cases-page"
    >
      {/* En-tête de section et action principale */}
      <div className="flex flex-col gap-4 border-b border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-h1 text-primary">Tableau de bord des enquêtes</h1>
          <p className="mt-1 text-body text-secondary">
            Panorama et pilotage des dossiers d'investigation au sein de l'organisation
          </p>
        </div>

        {canCreate && (
          <Button
            variant="primary"
            size="md"
            onClick={() => setIsCreateModalOpen(true)}
            data-testid="create-case-button"
          >
            <FolderPlus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Nouvelle enquête</span>
          </Button>
        )}
      </div>

      {/* Cartes de synthèse KPI */}
      {!isForbidden && !isError && (
        <section
          aria-label="Synthèse des enquêtes"
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
          data-testid="cases-kpi-grid"
        >
          <Card>
            <CardContent className="p-4">
              <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                Total enquêtes
              </p>
              <p className="mt-1 font-mono text-display text-primary" data-testid="kpi-total">
                {kpis.total}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                Ouverts (page)
              </p>
              <p className="mt-1 font-mono text-display text-primary-text" data-testid="kpi-open">
                {kpis.openCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                En cours (page)
              </p>
              <p className="mt-1 font-mono text-display text-primary" data-testid="kpi-in-progress">
                {kpis.inProgressCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                Revue &amp; clôturés (page)
              </p>
              <p
                className="mt-1 font-mono text-display text-success"
                data-testid="kpi-review-closed"
              >
                {kpis.reviewOrClosedCount}
              </p>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Barre d'outils : recherche, filtres par statut et tri */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filtrer par statut"
        >
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.value
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => handleStatusChange(filter.value)}
                disabled={isForbidden}
                aria-pressed={active}
                data-testid={`filter-status-${filter.value}`}
                className={cn(
                  'rounded-md border px-3 py-1.5 text-small font-semibold transition-colors duration-fast',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
                  active
                    ? 'border-primary-text bg-canvas text-primary-text'
                    : 'border-subtle bg-surface text-secondary hover:bg-raised hover:text-primary',
                )}
              >
                {filter.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <CasesSearchBar
            value={searchInput}
            onChange={handleSearchChange}
            disabled={isForbidden}
          />
          <div className="w-full sm:w-48">
            <Select
              value={sortOption}
              onValueChange={(val) => handleSortChange(val as CaseSortOption)}
              disabled={isForbidden}
            >
              <SelectTrigger aria-label="Trier les enquêtes" data-testid="cases-sort-select">
                <SelectValue placeholder="Trier par" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Rendu des 5 états obligatoires */}
      {isForbidden ? (
        <CasesForbiddenBanner />
      ) : isError ? (
        <CasesErrorBanner
          message={error?.message || 'Échec du chargement des dossiers.'}
          onRetry={() => void refetch()}
        />
      ) : isLoading ? (
        <CasesLoadingSkeleton rowCount={DEFAULT_PAGE_SIZE} />
      ) : !data || data.items.length === 0 ? (
        <CasesEmptyState
          hasActiveFilters={hasActiveFilters}
          canCreate={canCreate}
          onCreate={() => setIsCreateModalOpen(true)}
          onResetFilters={handleResetFilters}
        />
      ) : (
        <div className="space-y-4">
          <CasesTable items={data.items} />
          <CasesPagination
            page={page}
            limit={data.limit}
            total={data.total}
            hasMore={data.has_more}
            onPageChange={setPage}
            disabled={isFetching}
          />
        </div>
      )}

      <CreateCaseModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />
    </div>
  )
}
