import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, X } from 'lucide-react'
import type { UpdateCasePayload, CaseStatus } from '../api/cases-types'
import { CASE_STATUS_UPPERCASE_LABELS } from '../api/cases-types'
import { apiClient } from '../api/client'
import type { components } from '../api/schema'
import { queryKeys } from '../app/queryKeys'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { toast } from '../components/ui'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import { useUpdateCase } from '../features/cases/hooks/useUpdateCase'
import { useUpdateCaseStatus } from '../features/cases/hooks/useUpdateCaseStatus'
import { useSessionUser } from '../features/auth/hooks/useSessionUser'
import {
  CaseContextLoadingSkeleton,
  CaseContextView,
  CaseContextEditForm,
} from '../features/cases/components'

type InvestigationRunOut = components['schemas']['InvestigationRunOut']

export function CaseContextPage() {
  const { caseId } = useParams<{ caseId: string }>()
  const shell = useCaseShellContext()
  const sessionUser = useSessionUser()
  const safeCaseId = shell?.caseId ?? caseId ?? ''

  const [isEditing, setIsEditing] = useState(false)
  const [successNotification, setSuccessNotification] = useState<string | null>(null)
  const [statusErrorNotification, setStatusErrorNotification] = useState<string | null>(null)
  const [lastSavedPayload, setLastSavedPayload] = useState<UpdateCasePayload | null>(null)

  const standaloneDetail = useCaseDetail(safeCaseId, { enabled: !shell })
  const caseData = shell?.caseData ?? standaloneDetail.data

  const latestRunQuery = useQuery<InvestigationRunOut | null>({
    queryKey: queryKeys.run.list(safeCaseId),
    enabled: Boolean(safeCaseId && caseData),
    retry: false,
    queryFn: async () => {
      const { data, response } = await apiClient.GET('/api/v1/cases/{case_id}/investigations', {
        params: { path: { case_id: safeCaseId } },
      })
      if (!response.ok || !data) return null
      const items = (data as { items?: InvestigationRunOut[] }).items ?? []
      return (
        [...items].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0] ??
        null
      )
    },
  })

  const {
    mutateAsync: updateCaseMutation,
    isPending: isSaving,
    error: updateError,
    reset: resetUpdateError,
  } = useUpdateCase()

  const { mutateAsync: updateCaseStatusMutation, isPending: isUpdatingStatus } =
    useUpdateCaseStatus()

  const isReadOnly =
    shell?.isReadOnly ??
    (sessionUser?.role === 'viewer' ||
      Boolean(
        caseData?.members &&
          sessionUser?.userName &&
          caseData.members.some(
            (m) =>
              (m.email === sessionUser.userName || m.name === sessionUser.userName) &&
              m.role === 'viewer',
          ),
      ))

  const handleSave = async (payload: UpdateCasePayload) => {
    if (!safeCaseId) return
    setLastSavedPayload(payload)
    try {
      await updateCaseMutation({ caseId: safeCaseId, payload })
      setIsEditing(false)
      setSuccessNotification("Dossier d'investigation mis à jour avec succès.")
      toast({
        title: "Dossier d'investigation mis à jour avec succès.",
        variant: 'success',
      })
    } catch {
      // L'erreur est gérée via updateError et affichée dans le formulaire
    }
  }

  const handleStatusChange = async (newStatus: CaseStatus) => {
    if (!safeCaseId) return
    setStatusErrorNotification(null)
    try {
      const updated = await updateCaseStatusMutation({
        caseId: safeCaseId,
        payload: { status: newStatus },
      })
      const statusLabel = CASE_STATUS_UPPERCASE_LABELS[updated.status] || updated.status
      const message = `Statut du dossier mis à jour avec succès : ${statusLabel}.`
      setSuccessNotification(message)
      toast({
        title: message,
        variant: 'success',
      })
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Échec de la mise à jour du statut du dossier.'
      setStatusErrorNotification(message)
      toast({
        title: 'Transition de statut refusée',
        description: message,
        variant: 'critical',
      })
    }
  }

  const handleRetrySave = () => {
    if (lastSavedPayload && safeCaseId) {
      resetUpdateError()
      void handleSave(lastSavedPayload)
    }
  }

  const handleCancelEdit = () => {
    resetUpdateError()
    setLastSavedPayload(null)
    setIsEditing(false)
  }

  if (!caseData) {
    return <CaseContextLoadingSkeleton />
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6" data-testid="case-context-page">
      {successNotification && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between rounded-md border border-success/60 bg-surface p-3 text-body font-semibold text-primary"
          data-testid="case-update-success-notification"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-success" strokeWidth={1.5} aria-hidden="true" />
            <span>{successNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessNotification(null)}
            className="rounded-sm p-1 text-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text"
            aria-label="Fermer la notification"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}

      {statusErrorNotification && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-center justify-between rounded-md border border-critical bg-surface p-3 text-small text-primary"
          data-testid="case-status-error-notification"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-critical" strokeWidth={1.5} aria-hidden="true" />
            <span>{statusErrorNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusErrorNotification(null)}
            className="rounded-sm p-1 text-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text"
            aria-label="Fermer la notification d'erreur"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}

      {isEditing ? (
        <CaseContextEditForm
          caseData={caseData}
          onCancel={handleCancelEdit}
          onSave={handleSave}
          isSaving={isSaving}
          saveError={updateError}
          onRetrySave={handleRetrySave}
        />
      ) : (
        <CaseContextView
          caseData={caseData}
          latestRun={latestRunQuery.data ?? null}
          onEdit={() => setIsEditing(true)}
          onStatusChange={handleStatusChange}
          isUpdatingStatus={isUpdatingStatus}
          isReadOnly={isReadOnly}
        />
      )}
    </div>
  )
}
