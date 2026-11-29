import { useMemo, useState } from 'react'
import { ACTIVITY_LOG_NOTE, formatUtcTimestamp } from '../constants'
import { cn } from '../../../lib/cn'
import type { ActivityEntry } from '../types'

export interface ActivityLogProps {
  readonly entries: readonly ActivityEntry[]
}

/** Journal horodaté UTC en JetBrains Mono avec filtre par agent (Story 13.3 / F4.3). */
export function ActivityLog({ entries }: ActivityLogProps) {
  const [selectedAgent, setSelectedAgent] = useState<string>('ALL')

  const agentOptions = useMemo(() => {
    const unique = new Set<string>()
    for (const entry of entries) {
      unique.add(entry.agentName)
    }
    return Array.from(unique)
  }, [entries])

  const filteredEntries = useMemo(() => {
    if (selectedAgent === 'ALL') return entries
    return entries.filter((entry) => entry.agentName === selectedAgent)
  }, [entries, selectedAgent])

  return (
    <section
      className="space-y-3 rounded-lg border border-subtle bg-surface p-4 font-mono"
      aria-labelledby="run-activity-heading"
      data-testid="run-activity-log"
    >
      <div>
        <h2
          id="run-activity-heading"
          className="font-display text-body-strong uppercase tracking-wide text-primary"
        >
          Journal d’activité (UTC)
        </h2>
        <p className="mt-1 font-body text-small text-secondary">{ACTIVITY_LOG_NOTE}</p>
      </div>

      {agentOptions.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filtrer le journal par agent"
          data-testid="run-activity-filter"
        >
          <button
            type="button"
            onClick={() => setSelectedAgent('ALL')}
            aria-pressed={selectedAgent === 'ALL'}
            data-testid="run-activity-filter-all"
            className={cn(
              'rounded-sm border px-2 py-1 font-body text-small font-semibold transition-colors duration-fast',
              selectedAgent === 'ALL'
                ? 'border-agent bg-canvas text-agent'
                : 'border-subtle bg-canvas text-secondary hover:bg-raised hover:text-primary',
            )}
          >
            Tous
          </button>
          {agentOptions.map((agentName) => (
            <button
              key={agentName}
              type="button"
              onClick={() => setSelectedAgent(agentName)}
              aria-pressed={selectedAgent === agentName}
              data-testid={`run-activity-filter-${agentName.toLowerCase()}`}
              className={cn(
                'rounded-sm border px-2 py-1 font-body text-small font-semibold transition-colors duration-fast',
                selectedAgent === agentName
                  ? 'border-agent bg-canvas text-agent'
                  : 'border-subtle bg-canvas text-secondary hover:bg-raised hover:text-primary',
              )}
            >
              {agentName}
            </button>
          ))}
        </div>
      )}

      {entries.length === 0 ? (
        <p
          className="font-mono text-mono text-secondary"
          role="status"
          data-testid="run-activity-empty"
        >
          Initialisation du flux d'activité...
        </p>
      ) : filteredEntries.length === 0 ? (
        <p className="font-mono text-mono text-secondary" data-testid="run-activity-empty-filtered">
          Aucun événement pour cet agent.
        </p>
      ) : (
        <ol
          className="max-h-96 space-y-2 overflow-y-auto font-mono text-mono text-primary"
          data-testid="run-activity-entries"
        >
          {filteredEntries.map((entry) => (
            <li
              key={entry.id}
              className="rounded-sm border border-subtle bg-canvas p-2"
              data-testid={`run-activity-entry-${entry.id}`}
            >
              <time className="text-agent" dateTime={entry.timestamp}>
                {formatUtcTimestamp(entry.timestamp)}
              </time>
              <span className="ml-2 text-primary">
                {entry.agentName} — {entry.eventLabel}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="font-body text-small text-secondary">Lecture seule</p>
    </section>
  )
}
