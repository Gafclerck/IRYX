import { DEFAULT_PAGE_SIZE, type CaseSortOption, type CaseStatus } from '../api/cases-types'

export interface CaseListKeyParams {
  readonly orgId?: string | null
  readonly page?: number
  readonly limit?: number
  readonly search?: string
  readonly status?: CaseStatus | 'all'
  readonly sort?: CaseSortOption
}

export interface OffsetPaginationKeyParams {
  readonly limit?: number
  readonly offset?: number
}

export type FilterKeyParams = Readonly<Record<string, unknown>>

function normalizeFilterParams(params: FilterKeyParams = {}): Record<string, unknown> {
  const normalized: Record<string, unknown> = {}
  for (const key of Object.keys(params).sort()) {
    const raw = params[key]
    if (raw === undefined || raw === null) continue
    if (typeof raw === 'string') {
      const trimmed = raw.trim()
      if (!trimmed) continue
      normalized[key] = trimmed
      continue
    }
    normalized[key] = raw
  }
  return normalized
}

/**
 * Registre hiérarchique unique des clés TanStack Query (Story 10.4).
 *
 * Chaque domaine expose un préfixe racine (`all`) et des fabriques de clés
 * déterministes pour garantir des invalidations cohérentes entre écrans sans
 * collision ni chaîne littérale dispersée.
 */
export const queryKeys = {
  organizations: {
    all: ['organizations'] as const,
    list: () => ['organizations', 'list'] as const,
    me: () => ['organizations', 'me'] as const,
    detail: (orgId: string) => ['organizations', 'detail', orgId] as const,
    members: (orgId: string) => ['organizations', 'members', orgId] as const,
  },
  cases: {
    all: ['cases'] as const,
    lists: () => ['cases', 'list'] as const,
    list: (params: CaseListKeyParams = {}) =>
      [
        'cases',
        'list',
        {
          ...(params.orgId ? { orgId: params.orgId } : {}),
          page: params.page && params.page > 0 ? params.page : 1,
          limit: params.limit ?? DEFAULT_PAGE_SIZE,
          search: (params.search ?? '').trim(),
          status: params.status ?? 'all',
          sort: params.sort ?? 'updated_desc',
        },
      ] as const,
    details: () => ['cases', 'detail'] as const,
    detail: (caseId: string) => ['cases', 'detail', caseId] as const,
  },
  evidence: {
    all: ['evidence'] as const,
    byCase: (caseId: string) => ['evidence', caseId] as const,
    list: (caseId: string, params: OffsetPaginationKeyParams = {}) =>
      [
        'evidence',
        caseId,
        'list',
        {
          limit: params.limit ?? 50,
          offset: params.offset ?? 0,
        },
      ] as const,
    detail: (caseId: string, evidenceId: string) =>
      ['evidence', caseId, 'detail', evidenceId] as const,
    ingestionStatus: (caseId: string, evidenceId: string) =>
      ['evidence', caseId, 'ingestion-status', evidenceId] as const,
    ingestionPoll: (caseId: string, pendingIds: readonly string[]) =>
      ['evidence', caseId, 'ingestion-poll', pendingIds] as const,
  },
  plan: {
    all: ['plan'] as const,
    byCase: (caseId: string) => ['plan', caseId] as const,
    runs: (caseId: string) => ['plan', caseId, 'runs'] as const,
    active: (caseId: string) => ['plan', caseId, 'active-plan'] as const,
    detail: (caseId: string, runId: string) => ['plan', caseId, 'detail', runId] as const,
  },
  run: {
    all: ['run'] as const,
    byCase: (caseId: string) => ['run', caseId] as const,
    list: (caseId: string) => ['run', caseId, 'list'] as const,
    latest: (caseId: string) => ['run', caseId, 'latest'] as const,
    supervision: (caseId: string) => ['run', caseId, 'supervision'] as const,
    detail: (caseId: string, runId: string) => ['run', caseId, 'detail', runId] as const,
  },
  results: {
    all: ['results'] as const,
    byCase: (caseId: string) => ['results', caseId] as const,
    timeline: (caseId: string, params: FilterKeyParams = {}) =>
      ['results', caseId, 'timeline', normalizeFilterParams(params)] as const,
    correlations: (caseId: string) => ['results', caseId, 'correlations'] as const,
    observations: (caseId: string, params: FilterKeyParams = {}) =>
      ['results', caseId, 'observations', normalizeFilterParams(params)] as const,
    source: (caseId: string, observationId: string) =>
      ['results', caseId, 'source', observationId] as const,
    toolExecutions: (caseId: string, params: FilterKeyParams = {}) =>
      ['results', caseId, 'tool-executions', normalizeFilterParams(params)] as const,
  },
  review: {
    all: ['review'] as const,
    byCase: (caseId: string) => ['review', caseId] as const,
    findings: (caseId: string, params: FilterKeyParams = {}) =>
      ['review', caseId, 'findings', normalizeFilterParams(params)] as const,
    findingDetail: (caseId: string, findingId: string) =>
      ['review', caseId, 'finding', findingId] as const,
    anonymizedPreview: (caseId: string, runId: string) =>
      ['review', caseId, 'anonymized-preview', runId] as const,
  },
  report: {
    all: ['report'] as const,
    byCase: (caseId: string) => ['report', caseId] as const,
    current: (caseId: string) => ['report', caseId, 'current'] as const,
    list: (caseId: string) => ['report', caseId, 'list'] as const,
    filteredList: (caseId: string, format: string) =>
      ['report', caseId, 'list', { format }] as const,
    task: (caseId: string, taskId: string) => ['report', caseId, 'task', taskId] as const,
  },
  audit: {
    all: ['audit'] as const,
    byCase: (caseId: string) => ['audit', caseId] as const,
    trail: (caseId: string, params: FilterKeyParams = {}) =>
      ['audit', caseId, 'trail', normalizeFilterParams(params)] as const,
  },
} as const
