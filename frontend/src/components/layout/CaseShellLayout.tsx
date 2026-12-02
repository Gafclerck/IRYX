import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Database,
  FileCheck2,
  FileText,
  FolderX,
  GitCompareArrows,
  ListChecks,
  ScrollText,
  UserCheck,
} from 'lucide-react'
import { getCurrentUser } from '../../api/auth'
import { getLatestCaseInvestigationRun } from '../../api/investigations'
import type { components } from '../../api/schema'
import { queryKeys } from '../../app/queryKeys'
import { useSessionUser } from '../../features/auth/hooks/useSessionUser'
import { CasesStatusBadge } from '../../features/cases/components/CasesStatusBadge'
import { useCaseDetail } from '../../features/cases/hooks/useCaseDetail'
import { cn } from '../../lib/cn'
import { Button, Card, CardContent, toast } from '../ui'
import { ErrorState, ForbiddenState, LoadingSkeleton } from '../feedback'
import { CaseShellContext, type CaseShellContextValue } from './case-shell-context'
import { useActiveOrganization } from './organization-context'

type InvestigationRunOut = components['schemas']['InvestigationRunOut']

export interface CaseShellLayoutProps {
  readonly children?: ReactNode
}

interface SidebarStep {
  readonly number: number
  readonly label: string
  readonly path: string
  readonly exact?: boolean
  readonly icon: typeof FileText
  readonly badge?: string
  readonly isAgentStep?: boolean
}

export function CaseShellLayout({ children }: CaseShellLayoutProps) {
  const { caseId } = useParams<{ caseId: string }>()
  const safeCaseId = caseId ?? ''
  const location = useLocation()
  const navigate = useNavigate()
  const sessionUser = useSessionUser()
  const { activeOrgRole } = useActiveOrganization()
  const [copiedId, setCopiedId] = useState(false)
  const forbiddenToastedRef = useRef<string | null>(null)

  const { data: caseData, isLoading, isError, error, refetch } = useCaseDetail(safeCaseId)

  const isForbidden = error?.status === 403
  const isNotFound = error?.status === 404

  // Notification Toast unique en cas de 403 sur le dossier
  useEffect(() => {
    if (isForbidden && forbiddenToastedRef.current !== safeCaseId) {
      forbiddenToastedRef.current = safeCaseId
      toast({
        title: 'Accès refusé',
        description: "Vous n'avez pas accès à ce dossier.",
        variant: 'critical',
      })
    }
  }, [isForbidden, safeCaseId])

  // Récupération et rafraîchissement cohérent du run actif pour refléter l'avancement dans la sidebar
  const runsQuery = useQuery<InvestigationRunOut | null>({
    queryKey: queryKeys.run.latest(safeCaseId),
    enabled: Boolean(safeCaseId && caseData && !isForbidden && !isNotFound),
    retry: false,
    staleTime: 0,
    refetchInterval: (query) => {
      const currentStatus = query.state.data?.status
      return currentStatus === 'pending' || currentStatus === 'running' ? 3000 : false
    },
    queryFn: () => getLatestCaseInvestigationRun(safeCaseId),
  })

  const latestRun = runsQuery.data ?? null

  const meQuery = useQuery<string | null>({
    queryKey: queryKeys.organizations.me(),
    enabled: Boolean(
      safeCaseId && !sessionUser?.userName && caseData && !isForbidden && !isNotFound,
    ),
    retry: false,
    queryFn: async () => {
      const me = await getCurrentUser()
      return me?.email ?? null
    },
  })

  const effectiveUserName = sessionUser?.userName ?? meQuery.data ?? undefined
  const effectiveRole = (sessionUser?.role ?? activeOrgRole)?.toLowerCase()

  const isReadOnly = useMemo(() => {
    if (effectiveRole === 'viewer') return true
    if (!caseData?.members || !effectiveUserName) return false
    return caseData.members.some(
      (m) =>
        (m.email === effectiveUserName || m.name === effectiveUserName) &&
        m.role.toLowerCase() === 'viewer',
    )
  }, [caseData?.members, effectiveRole, effectiveUserName])

  const canViewAuditTrail = useMemo(() => {
    if (effectiveRole === 'admin' || effectiveRole === 'investigator') return true
    if (!caseData?.members || !effectiveUserName) return false
    return caseData.members.some((m) => {
      const memberRole = m.role.toLowerCase()
      return (
        (m.email === effectiveUserName || m.name === effectiveUserName) &&
        (memberRole === 'admin' || memberRole === 'investigator')
      )
    })
  }, [caseData?.members, effectiveRole, effectiveUserName])

  const handleCopyCaseId = async () => {
    try {
      if (navigator.clipboard && safeCaseId) {
        await navigator.clipboard.writeText(safeCaseId)
        setCopiedId(true)
        setTimeout(() => setCopiedId(false), 2000)
      }
    } catch {
      // Presse-papier indisponible
    }
  }

  // 1. Accès refusé (403) : bloque strictement <Outlet /> sans fuite de données
  if (isForbidden) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8" data-testid="case-forbidden-state">
        <ForbiddenState
          title="Accès refusé"
          message="Vous n'avez pas accès à ce dossier"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/cases')}
              data-testid="forbidden-back-btn"
            >
              Retour aux dossiers
            </Button>
          }
          data-testid="forbidden-notification"
        />
      </div>
    )
  }

  // 2. Dossier introuvable (404) : écran neutre bloquant <Outlet />
  if (isNotFound) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-12" data-testid="case-not-found-state">
        <Card className="border-subtle bg-surface">
          <CardContent className="space-y-4 p-8 text-center">
            <FolderX
              className="mx-auto h-10 w-10 text-secondary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h1 className="font-display text-h2 text-primary">Dossier introuvable</h1>
              <p className="text-body text-secondary">
                Le dossier demandé n'existe pas ou a été archivé.
              </p>
            </div>
            <div>
              <Button asChild variant="secondary" size="sm">
                <Link to="/cases" data-testid="not-found-back-link">
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Retour aux dossiers</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // 3. Erreur technique (5xx / réseau)
  if (isError) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8" data-testid="case-error-state">
        <ErrorState
          title="Impossible de charger le dossier"
          message={error?.message || 'Erreur lors du chargement des informations du dossier.'}
          onRetry={() => void refetch()}
          retryTestId="retry-load-btn"
          data-testid="case-load-error-banner"
        />
      </div>
    )
  }

  // 4. Chargement initial centralisé
  if (isLoading || !caseData) {
    return (
      <div
        className="flex min-h-[calc(100vh-56px)] flex-col md:flex-row"
        data-testid="case-shell-loading"
      >
        <aside className="w-full shrink-0 border-b border-subtle bg-surface p-4 md:w-[240px] md:border-b-0 md:border-r">
          <LoadingSkeleton rows={5} label="Chargement de l'enquête..." />
        </aside>
        <div className="flex-1 p-6">
          <LoadingSkeleton rows={4} label="Chargement du contexte..." />
        </div>
      </div>
    )
  }

  const currentPhase = latestRun?.current_phase
  const isWaitingH1 = currentPhase === 'gate_h1' || currentPhase === 'waiting_h1'
  const isWaitingH2 = currentPhase === 'gate_h2' || currentPhase === 'waiting_h2'
  const isWaitingH3 = currentPhase === 'gate_h3' || currentPhase === 'waiting_h3'

  const runBadge =
    latestRun?.status === 'running'
      ? 'EN COURS'
      : latestRun?.status === 'paused'
        ? 'PAUSE'
        : latestRun?.status === 'completed'
          ? 'OK'
          : latestRun?.status === 'failed'
            ? 'ÉCHEC'
            : undefined

  const steps: readonly SidebarStep[] = [
    {
      number: 1,
      label: 'Contexte',
      path: `/cases/${safeCaseId}`,
      exact: true,
      icon: FileText,
    },
    {
      number: 2,
      label: 'Preuves',
      path: `/cases/${safeCaseId}/evidence`,
      icon: Database,
      badge: caseData.evidence_count > 0 ? String(caseData.evidence_count) : undefined,
    },
    {
      number: 3,
      label: 'Plan H1',
      path: `/cases/${safeCaseId}/plan`,
      icon: ListChecks,
      badge: isWaitingH1 ? 'H1' : undefined,
    },
    {
      number: 4,
      label: 'Agents',
      path: `/cases/${safeCaseId}/run`,
      icon: Bot,
      isAgentStep: true,
      badge: runBadge,
    },
    {
      number: 5,
      label: 'Résultats',
      path: `/cases/${safeCaseId}/results`,
      icon: GitCompareArrows,
    },
    {
      number: 6,
      label: 'Revue H2/H3',
      path: `/cases/${safeCaseId}/review`,
      icon: UserCheck,
      badge: isWaitingH2 ? 'H2' : isWaitingH3 ? 'H3' : undefined,
    },
    {
      number: 7,
      label: 'Rapports',
      path: `/cases/${safeCaseId}/report`,
      icon: FileCheck2,
    },
    ...(canViewAuditTrail
      ? [
          {
            number: 8,
            label: "Journal d'audit",
            path: `/cases/${safeCaseId}/audit`,
            icon: ScrollText,
          },
        ]
      : []),
  ]

  const isStepActive = (step: SidebarStep) => {
    if (step.exact) return location.pathname === step.path
    return location.pathname.startsWith(step.path)
  }

  const truncatedId = safeCaseId.length > 14 ? `${safeCaseId.slice(0, 8)}...` : safeCaseId

  const contextValue: CaseShellContextValue = {
    caseId: safeCaseId,
    caseData,
    isReadOnly,
    refetchCase: () => {
      void refetch()
    },
  }

  return (
    <CaseShellContext.Provider value={contextValue}>
      <div
        className="flex min-h-[calc(100vh-56px)] w-full flex-col bg-canvas text-primary md:flex-row"
        data-testid="case-shell-layout"
      >
        <aside
          aria-label="Navigation du dossier d'investigation"
          data-testid="case-sidebar"
          className="flex w-full shrink-0 flex-col justify-between border-b border-subtle bg-surface md:w-[240px] md:border-b-0 md:border-r"
        >
          <div className="space-y-4 p-4">
            <div>
              <Link
                to="/cases"
                className="inline-flex items-center gap-1.5 rounded-sm text-small font-semibold text-secondary transition-colors duration-fast hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                data-testid="back-to-cases-link"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Toutes les enquêtes</span>
              </Link>
            </div>

            <div className="space-y-2 border-b border-subtle pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-small font-semibold uppercase tracking-wider text-secondary">
                  Dossier actif
                </span>
                <CasesStatusBadge status={caseData.status} />
              </div>

              <h2
                className="line-clamp-2 font-display text-h3 text-primary"
                title={caseData.title}
                data-testid="sidebar-case-title"
              >
                {caseData.title}
              </h2>

              <div className="flex items-center justify-between rounded-sm border border-subtle bg-canvas px-2.5 py-1 font-mono text-small text-secondary">
                <span title={safeCaseId} data-testid="sidebar-case-id">
                  {truncatedId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCaseId}
                  aria-label="Copier l'identifiant du dossier"
                  title="Copier l'identifiant du dossier"
                  data-testid="copy-case-id-btn"
                  className="rounded-sm p-0.5 text-secondary transition-colors duration-fast hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text"
                >
                  {copiedId ? (
                    <Check
                      className="h-3.5 w-3.5 text-success"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <nav aria-label="Étapes de l'investigation">
              <ul className="space-y-1">
                {steps.map((step) => {
                  const active = isStepActive(step)
                  const StepIcon = step.icon
                  return (
                    <li key={step.number}>
                      <Link
                        to={step.path}
                        aria-current={active ? 'page' : undefined}
                        data-testid={`sidebar-step-${step.number}`}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-md px-3 py-2 text-body font-semibold transition-colors duration-fast',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
                          active
                            ? 'border-l-2 border-primary-text bg-canvas text-primary-text'
                            : 'text-secondary hover:bg-raised hover:text-primary',
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              'flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-small font-bold',
                              active
                                ? 'bg-primary-fill text-on-primary'
                                : 'bg-canvas text-secondary',
                            )}
                          >
                            {step.number}
                          </span>
                          <StepIcon
                            className={cn(
                              'h-4 w-4 shrink-0',
                              step.isAgentStep && !active ? 'text-agent' : '',
                            )}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span className="truncate">{step.label}</span>
                        </span>
                        {step.badge && (
                          <span className="shrink-0 rounded-sm border border-subtle bg-canvas px-1.5 py-0.5 font-mono text-small text-primary">
                            {step.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>
          </div>

          <div className="border-t border-subtle p-4">
            <div className="rounded-md border border-subtle bg-canvas p-3 text-small text-secondary">
              <p className="font-semibold text-primary">Environnement contrôlé</p>
              <p className="mt-1 leading-relaxed">
                Preuves scellées localement. Portes humaines H1, H2 et H3 actives.
              </p>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1 overflow-y-auto p-4 md:p-6">{children ?? <Outlet />}</div>
      </div>
    </CaseShellContext.Provider>
  )
}
