import { FolderPlus, RotateCcw } from 'lucide-react'
import { EmptyState } from '../../../components/feedback'
import { Button } from '../../../components/ui'

export interface CasesEmptyStateProps {
  readonly hasActiveFilters?: boolean
  readonly canCreate?: boolean
  readonly onCreate?: () => void
  readonly onResetFilters?: () => void
}

export function CasesEmptyState({
  hasActiveFilters = false,
  canCreate = true,
  onCreate,
  onResetFilters,
}: CasesEmptyStateProps) {
  if (hasActiveFilters) {
    return (
      <EmptyState
        title="Aucun dossier correspondant"
        description="Aucun dossier d'investigation ne correspond aux filtres ou à la recherche en cours."
        data-testid="cases-empty-state"
        action={
          onResetFilters ? (
            <Button
              variant="outline"
              size="md"
              onClick={onResetFilters}
              data-testid="cases-reset-filters-btn"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Réinitialiser les filtres</span>
            </Button>
          ) : undefined
        }
      />
    )
  }

  return (
    <div data-testid="cases-empty-state">
      <EmptyState
        title="Aucun dossier. Créez le premier."
        description="Votre organisation ne comporte encore aucun dossier d'investigation."
        data-testid="cases-empty-inner"
        action={
          canCreate && onCreate ? (
            <Button
              variant="primary"
              size="md"
              onClick={onCreate}
              data-testid="empty-create-case-btn"
            >
              <FolderPlus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Créer votre première enquête</span>
            </Button>
          ) : undefined
        }
      />
      <span className="sr-only" data-testid="cases-empty-message">
        Aucun dossier. Créez le premier.
      </span>
    </div>
  )
}
