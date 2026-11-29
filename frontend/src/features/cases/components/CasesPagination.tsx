import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../../../components/ui'

export interface CasesPaginationProps {
  readonly page: number
  readonly limit: number
  readonly total: number
  readonly hasMore: boolean
  readonly onPageChange: (newPage: number) => void
  readonly disabled?: boolean
}

export function CasesPagination({
  page,
  limit,
  total,
  hasMore,
  onPageChange,
  disabled = false,
}: CasesPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const startItem = total === 0 ? 0 : (page - 1) * limit + 1
  const endItem = Math.min(page * limit, total)

  const canGoPrevious = page > 1 && !disabled
  const canGoNext = hasMore && page < totalPages && !disabled

  return (
    <nav
      className="flex select-none flex-col items-center justify-between gap-3 pt-2 text-small text-secondary sm:flex-row"
      aria-label="Navigation de pagination des dossiers"
      data-testid="cases-pagination"
    >
      <div>
        <span data-testid="pagination-summary">
          Affichage de <strong className="font-mono font-semibold text-primary">{startItem}</strong>{' '}
          à <strong className="font-mono font-semibold text-primary">{endItem}</strong> sur{' '}
          <strong className="font-mono font-semibold text-primary">{total}</strong> dossier
          {total > 1 ? 's' : ''}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span className="mr-2 font-mono text-primary" data-testid="pagination-page-indicator">
          Page {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={!canGoPrevious}
          aria-label="Page précédente"
          data-testid="pagination-prev"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Précédent</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={!canGoNext}
          aria-label="Page suivante"
          data-testid="pagination-next"
        >
          <span>Suivant</span>
          <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}
