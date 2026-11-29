import { useState, useId } from 'react'
import { AlertTriangle, Calendar, Info, RotateCcw, Save, Server } from 'lucide-react'
import type { CaseDetail, UpdateCasePayload } from '../../../api/cases-types'
import { formatUtcDateTime } from '../../../lib/date'
import { updateCaseSchema } from '../schemas/updateCaseSchema'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Textarea,
} from '../../../components/ui'
import { CasesStatusBadge } from './CasesStatusBadge'

export interface CaseContextEditFormProps {
  readonly caseData: CaseDetail
  readonly onCancel: () => void
  readonly onSave: (payload: UpdateCasePayload) => Promise<void>
  readonly isSaving: boolean
  readonly saveError: Error | null
  readonly onRetrySave: () => void
}

export function CaseContextEditForm({
  caseData,
  onCancel,
  onSave,
  isSaving,
  saveError,
  onRetrySave,
}: CaseContextEditFormProps) {
  const [title, setTitle] = useState(caseData.title)
  const [description, setDescription] = useState(caseData.description ?? '')
  const [validationErrors, setValidationErrors] = useState<{
    title?: string
    description?: string
  }>({})

  const titleId = useId()
  const descriptionId = useId()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const parseResult = updateCaseSchema.safeParse({
      title,
      description,
    })

    if (!parseResult.success) {
      const fieldErrors: { title?: string; description?: string } = {}
      for (const issue of parseResult.error.issues) {
        if (issue.path[0] === 'title' && !fieldErrors.title) {
          fieldErrors.title = issue.message
        }
        if (issue.path[0] === 'description' && !fieldErrors.description) {
          fieldErrors.description = issue.message
        }
      }
      setValidationErrors(fieldErrors)
      return
    }

    setValidationErrors({})
    await onSave({
      title: parseResult.data.title,
      description: parseResult.data.description?.trim() || null,
    })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6"
      data-testid="case-context-edit-form"
      noValidate
    >
      <div className="flex flex-col gap-4 border-b border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-h1 text-primary">Modifier le contexte du dossier</h1>
          <p className="mt-1 text-small text-secondary">
            Mettez à jour le titre et la description en ligne avec validation immédiate
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={isSaving}
            data-testid="cancel-edit-btn"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Annuler</span>
          </Button>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isSaving}
            data-testid="save-case-btn"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>{isSaving ? 'Enregistrement...' : 'Enregistrer'}</span>
          </Button>
        </div>
      </div>

      {saveError && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex flex-col items-start justify-between gap-3 rounded-lg border border-critical bg-surface p-4 text-primary sm:flex-row sm:items-center"
          data-testid="case-update-error-banner"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-critical"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="text-body">
              {saveError.message || 'Erreur lors de la mise à jour du dossier.'}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onRetrySave}
            disabled={isSaving}
            data-testid="retry-update-btn"
          >
            Réessayer
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-h3">Informations modifiables</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor={titleId} className="block text-body font-semibold text-primary">
                Titre du dossier *
              </label>
              <Input
                id={titleId}
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (validationErrors.title) {
                    setValidationErrors((prev) => ({ ...prev, title: undefined }))
                  }
                }}
                disabled={isSaving}
                className={validationErrors.title ? 'border-critical' : undefined}
                data-testid="edit-title-input"
                aria-invalid={Boolean(validationErrors.title)}
                aria-describedby={validationErrors.title ? `${titleId}-error` : undefined}
              />
              {validationErrors.title && (
                <p
                  id={`${titleId}-error`}
                  role="alert"
                  className="mt-1 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
                  data-testid="edit-title-error"
                >
                  {validationErrors.title}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={descriptionId} className="block text-body font-semibold text-primary">
                Description de l'incident
              </label>
              <Textarea
                id={descriptionId}
                rows={5}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value)
                  if (validationErrors.description) {
                    setValidationErrors((prev) => ({ ...prev, description: undefined }))
                  }
                }}
                disabled={isSaving}
                placeholder="Décrivez les circonstances et le contexte de l'incident..."
                className={validationErrors.description ? 'border-critical resize-y' : 'resize-y'}
                data-testid="edit-description-input"
                aria-invalid={Boolean(validationErrors.description)}
                aria-describedby={
                  validationErrors.description ? `${descriptionId}-error` : undefined
                }
              />
              {validationErrors.description && (
                <p
                  id={`${descriptionId}-error`}
                  role="alert"
                  className="mt-1 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
                  data-testid="edit-description-error"
                >
                  {validationErrors.description}
                </p>
              )}
            </div>

            <div className="space-y-1.5 border-t border-subtle pt-3">
              <div className="text-small font-semibold text-secondary">
                Statut du dossier (lecture seule)
              </div>
              <CasesStatusBadge status={caseData.status} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-h3">Champs techniques</CardTitle>
            <Badge variant="outline">Lecture seule</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-2 rounded-md border border-subtle bg-canvas p-3 text-small text-secondary">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <p>
                Ces champs de qualification initiale sont verrouillés en mode lecture seule après la
                création du dossier.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-small font-semibold text-secondary">
                <Calendar
                  className="h-3.5 w-3.5 text-primary-text"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Date de l'incident (UTC)</span>
              </div>
              <Input
                type="text"
                disabled
                className="font-mono"
                value={
                  caseData.incident_date
                    ? formatUtcDateTime(caseData.incident_date)
                    : 'Non renseignée'
                }
                data-testid="edit-incident-date-disabled"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-small font-semibold text-secondary">
                <Server
                  className="h-3.5 w-3.5 text-primary-text"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Systèmes concernés</span>
              </div>
              <Input
                type="text"
                disabled
                value={caseData.affected_systems || 'Aucun système spécifié'}
                data-testid="edit-affected-systems-disabled"
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  )
}
