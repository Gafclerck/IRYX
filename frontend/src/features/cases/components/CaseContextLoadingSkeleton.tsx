import { LoadingSkeleton } from '../../../components/feedback'

export function CaseContextLoadingSkeleton() {
  return (
    <div data-testid="case-context-loading-skeleton">
      <LoadingSkeleton rows={5} label="Chargement du contexte du dossier" />
    </div>
  )
}
