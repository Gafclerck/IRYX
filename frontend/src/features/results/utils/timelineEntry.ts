import { formatUtcDateTime } from '../../../lib/date'
import { SOURCE_UNAVAILABLE_FIELD_LABEL } from '../constants'
import type { ObservationRead, TimelineEntry, TimelineEventOut } from '../types'

function readText(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

function readSourceLine(sourceLocation: string | null | undefined): string | null {
  if (!sourceLocation) return null
  const segments = sourceLocation.split(':')
  const candidate = segments[segments.length - 1]
  return candidate && /^\d+$/.test(candidate) ? candidate : null
}

export function timelineEventToEntry(event: TimelineEventOut): TimelineEntry {
  const details = event.details ?? {}
  const sourceLocation = event.source_location

  const fileNameLabel =
    readText(event.evidence_name) ??
    readText(details.file_name) ??
    readText(details.file) ??
    sourceLocation ??
    SOURCE_UNAVAILABLE_FIELD_LABEL
  const eventIdLabel = readText(details.event_id) ?? event.observation_id
  const lineLabel =
    readText(details.line) ?? readSourceLine(sourceLocation) ?? SOURCE_UNAVAILABLE_FIELD_LABEL
  const summaryLabel =
    readText(event.summary) ??
    readText(details.summary) ??
    readText(details.description) ??
    readText(details.message) ??
    event.tool_name

  const sortKey = event.timestamp_utc
  const timestampLabel = event.timestamp_utc
    ? formatUtcDateTime(event.timestamp_utc)
    : SOURCE_UNAVAILABLE_FIELD_LABEL

  return {
    id: event.observation_id,
    sortKey,
    timestampLabel,
    summaryLabel,
    sourceLabel: `${fileNameLabel} · ${eventIdLabel} · ligne ${lineLabel}`,
    fileNameLabel,
    eventIdLabel,
    lineLabel,
    toolName: event.tool_name,
    evidenceId: event.evidence_id ?? null,
    isCorrelated: Boolean(event.is_correlated),
    correlationMarker: event.correlation_marker ?? event.correlation_id ?? null,
    findings: event.findings ?? [],
  }
}

export function toTimelineEntry(observation: ObservationRead): TimelineEntry {
  const content = observation.normalized_content ?? {}
  const sourceLocation = observation.source_location

  const fileNameLabel =
    readText(content.file_name) ??
    readText(content.file) ??
    sourceLocation ??
    SOURCE_UNAVAILABLE_FIELD_LABEL
  const eventIdLabel = readText(content.event_id) ?? observation.id
  const lineLabel =
    readText(content.line) ?? readSourceLine(sourceLocation) ?? SOURCE_UNAVAILABLE_FIELD_LABEL
  const summaryLabel =
    readText(content.summary) ??
    readText(content.description) ??
    readText(content.message) ??
    observation.tool_name

  const sortKey = observation.timestamp_utc ?? observation.created_at
  const timestampLabel = observation.timestamp_utc
    ? formatUtcDateTime(observation.timestamp_utc)
    : SOURCE_UNAVAILABLE_FIELD_LABEL

  return {
    id: observation.id,
    sortKey,
    timestampLabel,
    summaryLabel,
    sourceLabel: `${fileNameLabel} · ${eventIdLabel} · ligne ${lineLabel}`,
    fileNameLabel,
    eventIdLabel,
    lineLabel,
    toolName: observation.tool_name,
    evidenceId: observation.source_id ?? null,
    isCorrelated: false,
    correlationMarker: null,
    findings: [],
  }
}

/** Tri UTC du bloc reçu : aucun filtrage ni chargement complémentaire côté client. */
export function buildTimelineEntries(
  items: readonly (TimelineEventOut | ObservationRead)[],
): readonly TimelineEntry[] {
  return items
    .map((item) => ('observation_id' in item ? timelineEventToEntry(item) : toTimelineEntry(item)))
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
}
