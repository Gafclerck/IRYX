import { apiClient } from './client'
import type { components } from './schema'

type InvestigationRunOut = components['schemas']['InvestigationRunOut']

/**
 * Normalise la réponse de GET /api/v1/cases/{case_id}/investigations.
 * Le contrat OpenAPI renvoie directement un tableau `InvestigationRunOut[]` ;
 * la lecture de `.items` reste conservée en repli défensif uniquement.
 */
export function extractInvestigationRuns(data: unknown): InvestigationRunOut[] {
  if (Array.isArray(data)) {
    return data as InvestigationRunOut[]
  }
  if (data && typeof data === 'object' && 'items' in data) {
    const items = (data as { items?: unknown }).items
    if (Array.isArray(items)) {
      return items as InvestigationRunOut[]
    }
  }
  return []
}

export function selectLatestInvestigationRun(
  runs: readonly InvestigationRunOut[],
): InvestigationRunOut | null {
  if (runs.length === 0) return null
  return (
    [...runs].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0] ?? null
  )
}

/**
 * Récupère la session d'investigation la plus récente d'un dossier.
 */
export async function getLatestCaseInvestigationRun(
  caseId: string,
): Promise<InvestigationRunOut | null> {
  const { data, response } = await apiClient.GET('/api/v1/cases/{case_id}/investigations', {
    params: { path: { case_id: caseId } },
  })
  if (!response.ok || !data) return null
  return selectLatestInvestigationRun(extractInvestigationRuns(data))
}
