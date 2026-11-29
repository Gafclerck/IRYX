import { describe, expect, it } from 'vitest'
import { DEFAULT_PAGE_SIZE } from '../api/cases-types'
import { queryKeys } from '../app/queryKeys'

describe('Registre hiérarchique queryKeys (Story 10.4)', () => {
  it('expose les 9 domaines attendus avec un préfixe racine stable', () => {
    expect(Object.keys(queryKeys).sort()).toEqual([
      'audit',
      'cases',
      'evidence',
      'organizations',
      'plan',
      'report',
      'results',
      'review',
      'run',
    ])

    expect(queryKeys.organizations.all).toEqual(['organizations'])
    expect(queryKeys.cases.all).toEqual(['cases'])
    expect(queryKeys.evidence.all).toEqual(['evidence'])
    expect(queryKeys.plan.all).toEqual(['plan'])
    expect(queryKeys.run.all).toEqual(['run'])
    expect(queryKeys.results.all).toEqual(['results'])
    expect(queryKeys.review.all).toEqual(['review'])
    expect(queryKeys.report.all).toEqual(['report'])
    expect(queryKeys.audit.all).toEqual(['audit'])
  })

  it('construit des clés hiérarchiques compatibles avec les invalidations par préfixe', () => {
    const listKey = queryKeys.cases.list()
    const normalizedListKey = queryKeys.cases.list({
      page: 1,
      limit: DEFAULT_PAGE_SIZE,
      search: '  ',
    })
    expect(listKey).toEqual(normalizedListKey)
    expect(listKey[2].limit).toBe(DEFAULT_PAGE_SIZE)
    expect(listKey.slice(0, 2)).toEqual(queryKeys.cases.lists())
    expect(listKey.slice(0, 1)).toEqual(queryKeys.cases.all)

    const detailKey = queryKeys.cases.detail('case-123')
    expect(detailKey.slice(0, 2)).toEqual(queryKeys.cases.details())
    expect(detailKey.slice(0, 1)).toEqual(queryKeys.cases.all)

    expect(queryKeys.evidence.detail('case-123', 'evi-1').slice(0, 2)).toEqual(
      queryKeys.evidence.byCase('case-123'),
    )
    expect(queryKeys.plan.detail('case-123', 'run-1').slice(0, 2)).toEqual(
      queryKeys.plan.byCase('case-123'),
    )
    expect(queryKeys.run.detail('case-123', 'run-1').slice(0, 2)).toEqual(
      queryKeys.run.byCase('case-123'),
    )
    expect(queryKeys.results.source('case-123', 'obs-1').slice(0, 2)).toEqual(
      queryKeys.results.byCase('case-123'),
    )
    expect(queryKeys.review.anonymizedPreview('case-123', 'run-1').slice(0, 2)).toEqual(
      queryKeys.review.byCase('case-123'),
    )
    expect(queryKeys.report.task('case-123', 'task-1').slice(0, 2)).toEqual(
      queryKeys.report.byCase('case-123'),
    )
    expect(queryKeys.audit.trail('case-123', { limit: 50 }).slice(0, 2)).toEqual(
      queryKeys.audit.byCase('case-123'),
    )
  })

  it('garantit l’absence de collision entre dossiers et domaines et normalise les filtres', () => {
    expect(queryKeys.cases.detail('case-1')).not.toEqual(queryKeys.cases.detail('case-2'))
    expect(queryKeys.evidence.byCase('case-1')).not.toEqual(queryKeys.run.byCase('case-1'))
    expect(queryKeys.organizations.members('org-1')).toEqual(['organizations', 'members', 'org-1'])
    expect(
      queryKeys.results.timeline('case-1', { search: '  evtx ', empty: '  ', omitted: undefined }),
    ).toEqual(queryKeys.results.timeline('case-1', { search: 'evtx' }))
  })
})
