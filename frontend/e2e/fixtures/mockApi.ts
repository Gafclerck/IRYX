import type { Page, Route } from '@playwright/test'

export interface MockApiOptions {
  readonly role?: 'admin' | 'investigator' | 'analyst' | 'viewer'
  readonly failRefreshOnce?: boolean
  readonly networkCutoffTimeline?: boolean
  readonly forbiddenCaseId?: string
}

export async function installMockApi(page: Page, options: MockApiOptions = {}) {
  const role = options.role ?? 'investigator'
  const email = `${role}@iryx.local`
  let accessToken = 'e2e-valid-access-token'
  let refreshAttempted = false
  let evidenceCount = 1
  let h1Validated = false
  let findingsState = [
    {
      id: 'finding-001',
      case_id: 'case-001',
      title: 'Exécution suspecte de PowerShell encodé',
      severity: 'high',
      confidence: 'high',
      finding_type: 'fact',
      status: 'proposed',
      observation_refs: ['case-001-obs-001'],
      tool_execution_refs: ['exec-001'],
      created_by: 'user-001',
      created_at: '2026-11-20T10:00:00Z',
    },
    {
      id: 'finding-002',
      case_id: 'case-001',
      title: 'Persistance probable par clé Run',
      severity: 'medium',
      confidence: 'medium',
      finding_type: 'inference',
      status: 'proposed',
      observation_refs: ['case-001-obs-002'],
      tool_execution_refs: [],
      created_by: 'user-001',
      created_at: '2026-11-20T10:05:00Z',
    },
  ]

  const evidences = [
    {
      id: 'evi-001',
      case_id: 'case-001',
      original_name: 'Security.evtx',
      file_size: 15482880,
      sha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
      detected_type: 'application/x-ms-evtx',
      imported_by: email,
      created_at: '2026-11-20T08:30:00Z',
    },
  ]

  const cases = [
    {
      id: 'case-001',
      organization_id: 'org-001',
      title: 'Incident Ransomware LockBit v3',
      description: 'Compromission initiale par pièce jointe malveillante',
      status: 'in_progress',
      created_by: email,
      created_at: '2026-11-20T08:15:00Z',
      updated_at: '2026-11-20T09:00:00Z',
      evidence_count: evidenceCount,
    },
  ]

  const timelineEvents = [
    {
      observation_id: 'case-001-obs-001',
      tool_name: 'Analyseur EVTX',
      tool_execution_id: 'exec-001',
      evidence_id: 'evi-001',
      evidence_name: 'Security.evtx',
      summary: 'Ouverture de session suspecte EventID 4624',
      source_location: 'Security.evtx:12',
      details: {
        file_name: 'Security.evtx',
        event_id: 'evt-4624',
        line: 12,
        sha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
        raw_text: 'EventID=4624\nCompte=CONTOSO\\admin\nSource=10.0.1.42',
      },
      findings: [
        {
          id: 'finding-001',
          title: 'Exécution suspecte de PowerShell encodé',
          severity: 'high',
          confidence: 'high',
          finding_type: 'fact',
        },
      ],
      correlation_marker: 'corr-finding-001',
      correlation_id: 'corr-finding-001',
      correlation_markers: ['corr-finding-001'],
      is_correlated: true,
      timestamp_utc: '2026-11-20T09:00:00Z',
    },
  ]

  const auditEvents = [
    {
      id: 'audit-001',
      case_id: 'case-001',
      actor_id: email,
      action: 'gate_h1_approved',
      target_type: 'investigation_run',
      target_id: 'run-e2e-001',
      payload_hash: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      details: { decision: 'approve', steps_count: 2 },
      created_at: '2026-11-20T09:01:00Z',
    },
    {
      id: 'audit-002',
      case_id: 'case-001',
      actor_id: email,
      action: 'gate_h3_approved',
      target_type: 'investigation_run',
      target_id: 'run-e2e-001',
      payload_hash: 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
      details: { decision: 'reject', mode: 'local_template' },
      created_at: '2026-11-20T11:30:00Z',
    },
  ]

  const json = (route: Route, body: unknown, status = 200, headers?: Record<string, string>) =>
    route.fulfill({
      status,
      contentType: 'application/json',
      headers,
      body: JSON.stringify(body),
    })

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()

    if (path === '/api/v1/auth/login' && method === 'POST') {
      return json(route, {
        access_token: accessToken,
        token_type: 'bearer',
        expires_in: 900,
      })
    }

    if (path === '/api/v1/auth/refresh' && method === 'POST') {
      if (options.failRefreshOnce) {
        refreshAttempted = true
      }
      accessToken = 'e2e-refreshed-access-token'
      return json(route, {
        access_token: accessToken,
        token_type: 'bearer',
        expires_in: 900,
      })
    }

    if (path === '/api/v1/auth/logout' && method === 'POST') {
      return json(route, { message: 'Déconnexion réussie.' })
    }

    if (path === '/api/v1/auth/me' && method === 'GET') {
      return json(route, {
        id: '00000000-0000-0000-0000-000000000001',
        email,
        is_active: true,
        created_at: '2026-11-25T00:00:00Z',
        updated_at: '2026-11-25T00:00:00Z',
      })
    }

    if (path === '/api/v1/organizations' && method === 'GET') {
      return json(route, {
        items: [
          {
            id: 'org-001',
            name: 'CERT National',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-20T00:00:00Z',
          },
        ],
        total: 1,
        total_items: 1,
        limit: 50,
        offset: 0,
        has_more: false,
      })
    }

    if (/^\/api\/v1\/organizations\/[^/]+\/members$/.test(path) && method === 'GET') {
      return json(route, {
        items: [
          {
            user_id: '00000000-0000-0000-0000-000000000001',
            email,
            role,
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-20T00:00:00Z',
          },
        ],
        total: 1,
        total_items: 1,
        limit: 50,
        offset: 0,
        has_more: false,
      })
    }

    if (
      (path === '/api/v1/cases' || /^\/api\/v1\/organizations\/[^/]+\/cases$/.test(path)) &&
      method === 'GET'
    ) {
      const orgMatch = path.match(/^\/api\/v1\/organizations\/([^/]+)\/cases$/)
      const orgId = orgMatch?.[1]
      const filteredCases = orgId ? cases.filter((c) => c.organization_id === orgId) : cases
      return json(route, {
        items: filteredCases.map((c) => ({ ...c, evidence_count: evidenceCount })),
        total: filteredCases.length,
        total_items: filteredCases.length,
        limit: 10,
        offset: 0,
        has_more: false,
      })
    }

    if (options.forbiddenCaseId && path.includes(`/cases/${options.forbiddenCaseId}`)) {
      return json(route, { detail: "Vous n'avez pas accès à ce dossier." }, 403)
    }

    if (/^\/api\/v1\/cases\/[^/]+$/.test(path) && method === 'GET') {
      const caseId = path.split('/').pop()!
      if (options.failRefreshOnce && !refreshAttempted) {
        return json(route, { detail: 'Jeton expiré.' }, 401)
      }
      return json(route, {
        ...cases[0]!,
        id: caseId,
        evidence_count: evidenceCount,
        members: [{ id: 'user-001', email, name: 'Opérateur E2E', role }],
      })
    }

    if (/^\/api\/v1\/cases\/[^/]+\/evidences$/.test(path) && method === 'GET') {
      return json(route, {
        items: evidences,
        total: evidences.length,
        total_items: evidences.length,
        limit: 50,
        offset: 0,
        has_more: false,
      })
    }

    if (/^\/api\/v1\/cases\/[^/]+\/evidences$/.test(path) && method === 'POST') {
      const newEvi = {
        id: 'evi-002',
        case_id: 'case-001',
        original_name: 'auth.log',
        file_size: 128,
        sha256: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        detected_type: 'text/plain',
        imported_by: email,
        created_at: '2026-11-20T09:05:00Z',
      }
      evidences.unshift(newEvi)
      evidenceCount = evidences.length
      return json(route, { evidence_id: newEvi.id, ingestion_run_id: 'ing-002' }, 202)
    }

    if (/\/evidences\/[^/]+\/ingestion-status$/.test(path) && method === 'GET') {
      return json(route, {
        status: 'completed',
        progress: 100,
        error_message: null,
        sha256: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        detected_type: 'text/plain',
      })
    }

    if (/^\/api\/v1\/cases\/[^/]+\/evidences\/[^/]+$/.test(path) && method === 'GET') {
      const eviId = path.split('/').pop()!
      const found = evidences.find((e) => e.id === eviId) ?? evidences[0]!
      return json(route, {
        ...found,
        ingestion_runs: [
          {
            id: 'ing-001',
            status: 'completed',
            progress: 100,
            started_at: '2026-11-20T08:31:00Z',
            completed_at: '2026-11-20T08:32:00Z',
            error_message: null,
          },
        ],
        observation_count: 1,
        observations: [
          {
            id: 'case-001-obs-001',
            tool_name: 'Analyseur EVTX',
            timestamp_utc: '2026-11-20T09:00:00Z',
            source_location: 'Security.evtx:12',
            raw_text: 'EventID=4624\nCompte=CONTOSO\\admin',
          },
        ],
      })
    }

    if (/^\/api\/v1\/cases\/[^/]+\/investigations$/.test(path)) {
      const run = {
        id: 'run-e2e-001',
        case_id: 'case-001',
        status: h1Validated ? 'completed' : 'running',
        current_phase: h1Validated ? 'reporting' : 'gate_h1',
        validated_plan: h1Validated ? {} : null,
        iteration_count: 1,
        error_count: 0,
        started_at: '2026-11-20T09:00:00Z',
        updated_at: '2026-11-20T09:10:00Z',
        phases: [
          {
            id: 'ph-1',
            investigation_run_id: 'run-e2e-001',
            phase_name: 'planner',
            status: 'completed',
            started_at: '2026-11-20T09:00:00Z',
            completed_at: '2026-11-20T09:01:00Z',
          },
          {
            id: 'ph-2',
            investigation_run_id: 'run-e2e-001',
            phase_name: 'executor',
            status: h1Validated ? 'completed' : 'pending',
            started_at: '2026-11-20T09:01:00Z',
            completed_at: h1Validated ? '2026-11-20T09:03:00Z' : null,
          },
          {
            id: 'ph-3',
            investigation_run_id: 'run-e2e-001',
            phase_name: 'analyst',
            status: h1Validated ? 'completed' : 'pending',
            started_at: '2026-11-20T09:03:00Z',
            completed_at: h1Validated ? '2026-11-20T09:05:00Z' : null,
          },
          {
            id: 'ph-4',
            investigation_run_id: 'run-e2e-001',
            phase_name: 'verifier',
            status: h1Validated ? 'completed' : 'pending',
            started_at: '2026-11-20T09:05:00Z',
            completed_at: h1Validated ? '2026-11-20T09:06:00Z' : null,
          },
          {
            id: 'ph-5',
            investigation_run_id: 'run-e2e-001',
            phase_name: 'reporting',
            status: h1Validated ? 'completed' : 'pending',
            started_at: '2026-11-20T09:06:00Z',
            completed_at: h1Validated ? '2026-11-20T09:07:00Z' : null,
          },
        ],
      }
      if (method === 'POST') return json(route, run, 201)
      return json(route, [run])
    }

    if (/\/investigations\/[^/]+\/plan$/.test(path) && method === 'GET') {
      return json(route, {
        summary: 'Plan forensique E2E.',
        steps: [
          {
            step_id: 1,
            tool_name: 'Analyseur EVTX',
            target_evidence_id: 'evi-001',
            rationale: 'Extraire les connexions anormales.',
            is_blocking: true,
            continue_on_error: false,
          },
        ],
      })
    }

    if (/\/investigations\/[^/]+\/gates\/h1$/.test(path) && method === 'POST') {
      h1Validated = true
      return json(route, {
        run_id: 'run-e2e-001',
        case_id: 'case-001',
        status: 'running',
        current_phase: 'executor',
        decision: 'approve',
        validated_plan: {},
        message: 'Plan validé.',
        phases: [],
      })
    }

    if (/\/investigations\/[^/]+$/.test(path) && method === 'GET') {
      if (options.networkCutoffTimeline) {
        return route.abort('failed')
      }
      return json(route, {
        id: 'run-e2e-001',
        case_id: 'case-001',
        status: 'completed',
        current_phase: 'reporting',
        validated_plan: {},
        iteration_count: 1,
        error_count: 0,
        started_at: '2026-11-20T09:00:00Z',
        updated_at: '2026-11-20T09:10:00Z',
        phases: [
          {
            id: 'ph-1',
            investigation_run_id: 'run-e2e-001',
            phase_name: 'planner',
            status: 'completed',
            started_at: '2026-11-20T09:00:00Z',
            completed_at: '2026-11-20T09:01:00Z',
          },
          {
            id: 'ph-2',
            investigation_run_id: 'run-e2e-001',
            phase_name: 'executor',
            status: 'completed',
            started_at: '2026-11-20T09:01:00Z',
            completed_at: '2026-11-20T09:03:00Z',
          },
        ],
      })
    }

    if (/\/timeline$/.test(path) && method === 'GET') {
      return json(route, {
        items: timelineEvents,
        events: timelineEvents,
        total: timelineEvents.length,
        total_items: timelineEvents.length,
        limit: 100,
        offset: 0,
        has_more: false,
      })
    }

    if (/\/timeline\/correlations$/.test(path) && method === 'GET') {
      return json(route, {
        case_id: 'case-001',
        correlations: [
          {
            correlation_marker: 'corr-finding-001',
            correlation_id: 'corr-finding-001',
            finding_id: 'finding-001',
            finding_title: 'Exécution suspecte de PowerShell encodé',
            finding: {
              id: 'finding-001',
              title: 'Exécution suspecte de PowerShell encodé',
              severity: 'high',
              confidence: 'high',
              finding_type: 'fact',
            },
            events: timelineEvents,
            undated_events: [],
            tools: ['Analyseur EVTX'],
            sources: ['evi-001'],
            evidence_ids: ['evi-001'],
            total_events: 1,
            events_count: 1,
            total_undated: 0,
            start_time: '2026-11-20T09:00:00Z',
            end_time: '2026-11-20T09:00:00Z',
            time_span_seconds: 0,
            is_multi_tool: false,
            is_multi_source: false,
          },
        ],
        total: 1,
        total_groups: 1,
      })
    }

    if (/\/tool-executions$/.test(path) && method === 'GET') {
      return json(route, {
        items: [
          {
            id: 'exec-001',
            case_id: 'case-001',
            tool_name: 'Analyseur EVTX',
            tool_version: '1.4.0',
            agent_role: 'executor',
            parameters: {},
            result_sha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
            duration_ms: 920,
            status: 'success',
            error_message: null,
            created_at: '2026-11-20T09:02:00Z',
          },
        ],
        total: 1,
        total_items: 1,
        limit: 50,
        offset: 0,
        has_more: false,
      })
    }

    if (/\/observations\/[^/]+$/.test(path) && method === 'GET') {
      return json(route, {
        id: 'case-001-obs-001',
        case_id: 'case-001',
        source_id: 'evi-001',
        tool_name: 'Analyseur EVTX',
        tool_execution_id: 'exec-001',
        normalized_content: {
          file_name: 'Security.evtx',
          event_id: 'evt-4624',
          line: 12,
          status: 'available',
          sha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
          raw_text: 'EventID=4624\nCompte=CONTOSO\\admin\nSource=10.0.1.42',
        },
        timestamp_utc: '2026-11-20T09:00:00Z',
        source_location: 'Security.evtx:12',
        created_at: '2026-11-20T09:00:00Z',
      })
    }

    if (/\/findings$/.test(path) && method === 'GET') {
      return json(route, {
        items: findingsState,
        total: findingsState.length,
        total_items: findingsState.length,
        limit: 100,
        offset: 0,
        has_more: false,
      })
    }

    if (/\/findings\/[^/]+\/review$/.test(path) && method === 'POST') {
      const findingId = path.split('/').slice(-2)[0]!
      const body = req.postDataJSON() as { action: 'validate' | 'reject' }
      findingsState = findingsState.map((f) =>
        f.id === findingId
          ? { ...f, status: body.action === 'validate' ? 'validated' : 'rejected' }
          : f,
      )
      return json(
        route,
        findingsState.find((f) => f.id === findingId)!,
      )
    }

    if (/\/gates\/h2$/.test(path) && method === 'POST') {
      return json(route, {
        run_id: 'run-e2e-001',
        case_id: 'case-001',
        status: 'running',
        current_phase: 'gate_h3',
        decision: 'proceed',
        message: 'Porte H2 validée.',
        phases: [],
      })
    }

    if (/\/anonymized-preview$/.test(path) && method === 'GET') {
      return json(route, {
        run_id: 'run-e2e-001',
        case_id: 'case-001',
        anonymized_text:
          'Synthèse pseudonymisée : exécution détectée sur <HOSTNAME_1> par <PERSON_1>.',
        entity_count: 2,
        has_entities: true,
      })
    }

    if (/\/gates\/h3$/.test(path) && method === 'POST') {
      return json(route, {
        run_id: 'run-e2e-001',
        case_id: 'case-001',
        status: 'running',
        current_phase: 'reporting',
        decision: 'reject',
        message: 'Génération déterministe locale activée sans appel LLM.',
        phases: [],
      })
    }

    if (/^\/api\/v1\/cases\/[^/]+\/reports$/.test(path) && method === 'GET') {
      return json(route, {
        items: [
          {
            id: 'rep-002',
            case_id: 'case-001',
            generation_id: 'gen-002',
            format: 'markdown',
            version: 2,
            status: 'validated',
            sha256: 'ff4dbdc771a4d8da01e1a46b65929966141f64691f128e62e966f062a673eeb6',
            content: "# Rapport d'incident\n\n## Synthèse\n\nExécution PowerShell confirmée.",
            created_at: '2026-11-20T12:30:00Z',
          },
        ],
        total: 1,
        total_items: 1,
        limit: 50,
        offset: 0,
        has_more: false,
      })
    }

    if (/\/reports\/[^/]+\/download$/.test(path) && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'text/markdown;charset=utf-8',
        headers: {
          'X-Report-SHA256': 'ff4dbdc771a4d8da01e1a46b65929966141f64691f128e62e966f062a673eeb6',
        },
        body: "# Rapport d'incident\n\n## Synthèse\n\nExécution PowerShell confirmée.",
      })
    }

    if (/\/audit-trail$/.test(path) && method === 'GET') {
      if (role === 'analyst' || role === 'viewer') {
        return json(
          route,
          { detail: "Accès refusé. Piste d'audit réservée aux rôles admin et investigator." },
          403,
        )
      }
      return json(route, {
        items: auditEvents,
        total: auditEvents.length,
        total_items: auditEvents.length,
        limit: 100,
        offset: 0,
        has_more: false,
      })
    }

    return json(route, { detail: `Mock route non gérée: ${method} ${path}` }, 404)
  })
}
