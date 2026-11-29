import { LoadingSkeleton } from '../../../components/feedback'

export interface CasesLoadingSkeletonProps {
  readonly rowCount?: number
}

export function CasesLoadingSkeleton({ rowCount = 5 }: CasesLoadingSkeletonProps) {
  return (
    <LoadingSkeleton
      rows={rowCount}
      label="Chargement des dossiers d'investigation en cours"
      data-testid="cases-loading-skeleton"
    />
  )
}
