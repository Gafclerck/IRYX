import { useEffect, useState, type FormEvent } from 'react'
import { Filter, RotateCcw } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import type { TimelineFilters } from '../types'

export interface TimelineFiltersBarProps {
  readonly value: TimelineFilters
  readonly disabled?: boolean
  readonly isFetching?: boolean
  readonly onApply: (filters: TimelineFilters) => void
  readonly onReset: () => void
}

/** Filtres transmis au serveur : source (evidence_id) et plage UTC (start_time/end_time). */
export function TimelineFiltersBar({
  value,
  disabled = false,
  isFetching = false,
  onApply,
  onReset,
}: TimelineFiltersBarProps) {
  const [draft, setDraft] = useState<TimelineFilters>(value)

  useEffect(() => {
    setDraft(value)
  }, [value])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onApply(draft)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-subtle bg-surface p-4"
      aria-labelledby="timeline-filters-heading"
      data-testid="timeline-filters"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="timeline-filters-heading"
          className="flex items-center gap-2 font-display text-h3 text-primary"
        >
          <Filter className="h-4 w-4 text-primary-text" strokeWidth={1.5} aria-hidden="true" />
          <span>Filtres de la chronologie</span>
        </h2>
        <span className="text-small text-secondary">Filtrage serveur en temps universel (UTC)</span>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <label className="space-y-1.5 text-small font-semibold text-secondary">
          <span>Source (identifiant)</span>
          <Input
            type="text"
            value={draft.sourceId}
            onChange={(event) => setDraft({ ...draft, sourceId: event.target.value })}
            disabled={disabled}
            placeholder="ex. evi-001"
            className="font-mono text-mono"
            data-testid="timeline-source-filter"
          />
        </label>
        <label className="space-y-1.5 text-small font-semibold text-secondary">
          <span>Début UTC</span>
          <Input
            type="datetime-local"
            value={draft.startDate}
            onChange={(event) => setDraft({ ...draft, startDate: event.target.value })}
            disabled={disabled}
            className="font-mono text-mono"
            data-testid="timeline-start-filter"
          />
        </label>
        <label className="space-y-1.5 text-small font-semibold text-secondary">
          <span>Fin UTC</span>
          <Input
            type="datetime-local"
            value={draft.endDate}
            onChange={(event) => setDraft({ ...draft, endDate: event.target.value })}
            disabled={disabled}
            className="font-mono text-mono"
            data-testid="timeline-end-filter"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={disabled || isFetching}
          data-testid="timeline-apply-filters"
        >
          Appliquer les filtres
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onReset}
          disabled={disabled || isFetching}
          data-testid="timeline-reset-filters"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>Réinitialiser les filtres</span>
        </Button>
      </div>
    </form>
  )
}
