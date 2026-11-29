import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, AlertOctagon, FolderPlus, Loader2, RefreshCw } from 'lucide-react'
import { createCaseSchema, type CreateCaseFormValues } from '../schemas/createCaseSchema'
import { useCreateCase } from '../hooks/useCreateCase'
import { INCIDENT_TYPE_OPTIONS, type CreateCaseResponse } from '../../../api/cases-types'
import { CaseCreationError } from '../../../api/cases'
import { useActiveOrganization } from '../../../components/layout/organization-context'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Textarea,
} from '../../../components/ui'

export interface CreateCaseModalProps {
  readonly isOpen: boolean
  readonly onClose: () => void
  readonly onSuccess: (createdCase: CreateCaseResponse) => void
}

export function CreateCaseModal({ isOpen, onClose, onSuccess }: CreateCaseModalProps) {
  const { activeOrgId } = useActiveOrganization()
  const [serverError, setServerError] = useState<{
    message: string
    isRetryable: boolean
  } | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    reset,
    setFocus,
  } = useForm<CreateCaseFormValues>({
    resolver: zodResolver(createCaseSchema),
    mode: 'onSubmit',
    defaultValues: {
      title: '',
      incident_date: '',
      incident_type: 'a_decider',
      affected_systems: '',
      description: '',
    },
  })

  useEffect(() => {
    if (isOpen) {
      setServerError(null)
      const nowUtcString = new Date().toISOString().slice(0, 16)
      reset({
        title: '',
        incident_date: nowUtcString,
        incident_type: 'a_decider',
        affected_systems: '',
        description: '',
      })
      const timer = setTimeout(() => {
        setFocus('title')
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [isOpen, reset, setFocus])

  const createCaseMutation = useCreateCase({ orgId: activeOrgId })
  const isPending = isSubmitting || createCaseMutation.isPending

  const onSubmit = async (values: CreateCaseFormValues) => {
    setServerError(null)
    try {
      const createdCase = await createCaseMutation.mutateAsync({
        title: values.title.trim(),
        incident_date: values.incident_date.trim(),
        incident_type: values.incident_type.trim(),
        affected_systems: values.affected_systems.trim(),
        description: values.description.trim(),
      })
      onClose()
      onSuccess(createdCase)
    } catch (err) {
      if (err instanceof CaseCreationError) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          for (const [field, msg] of Object.entries(err.fieldErrors)) {
            setError(field as keyof CreateCaseFormValues, { message: msg })
          }
        }
        const isRetryable = err.status === 0 || err.status >= 500
        setServerError({
          message: err.message,
          isRetryable,
        })
      } else {
        setServerError({
          message:
            err instanceof Error
              ? err.message
              : 'Une erreur imprévue est survenue lors de la création du dossier.',
          isRetryable: true,
        })
      }
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isPending) {
          onClose()
        }
      }}
    >
      <DialogContent
        className="max-w-2xl border-subtle bg-surface"
        data-testid="create-case-modal"
        hideCloseButton
      >
        <DialogHeader className="border-b border-subtle pb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FolderPlus
                className="h-5 w-5 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <DialogTitle id="create-case-modal-title" data-testid="create-case-modal-title">
                Nouveau dossier d'investigation
              </DialogTitle>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={isPending}
              aria-label="Fermer la modale"
              data-testid="create-case-close-button"
            >
              Fermer
            </Button>
          </div>
          <DialogDescription>
            Renseignez les éléments initiaux de cadrage de l'incident forensique.
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-critical bg-canvas p-3 text-body text-primary"
            data-testid="create-case-server-error"
          >
            <div className="flex items-start gap-2">
              <AlertOctagon
                className="mt-0.5 h-5 w-5 shrink-0 text-critical"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div>
                <span className="font-bold uppercase tracking-wide">ÉCHEC : </span>
                <span>{serverError.message}</span>
              </div>
            </div>
            {serverError.isRetryable && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSubmit(onSubmit)}
                disabled={isPending}
                data-testid="create-case-retry-button"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Réessayer</span>
              </Button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="create-case-title"
              className="block text-small font-semibold uppercase tracking-wide text-primary"
            >
              Titre du dossier *
            </label>
            <Input
              id="create-case-title"
              type="text"
              disabled={isPending}
              aria-invalid={errors.title ? 'true' : 'false'}
              aria-describedby={errors.title ? 'create-case-title-error' : undefined}
              placeholder="ex. Incident Ransomware sur serveurs de fichiers"
              {...register('title')}
            />
            {errors.title && (
              <p
                id="create-case-title-error"
                className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
                role="alert"
                data-testid="create-case-title-error"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0 text-critical"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{errors.title.message}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="create-case-incident-date"
                className="block text-small font-semibold uppercase tracking-wide text-primary"
              >
                Date de l'incident (UTC) *
              </label>
              <Input
                id="create-case-incident-date"
                type="datetime-local"
                disabled={isPending}
                className="font-mono"
                aria-invalid={errors.incident_date ? 'true' : 'false'}
                aria-describedby={
                  errors.incident_date ? 'create-case-incident-date-error' : undefined
                }
                {...register('incident_date')}
              />
              {errors.incident_date && (
                <p
                  id="create-case-incident-date-error"
                  className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
                  role="alert"
                  data-testid="create-case-incident-date-error"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0 text-critical"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{errors.incident_date.message}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="create-case-incident-type"
                className="block text-small font-semibold uppercase tracking-wide text-primary"
              >
                Type d'incident *
              </label>
              <select
                id="create-case-incident-type"
                disabled={isPending}
                aria-invalid={errors.incident_type ? 'true' : 'false'}
                aria-describedby={
                  errors.incident_type ? 'create-case-incident-type-error' : undefined
                }
                className="flex h-9 w-full rounded-md border border-control bg-surface px-3 py-2 text-body text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:bg-raised disabled:text-secondary"
                {...register('incident_type')}
              >
                {INCIDENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {errors.incident_type && (
                <p
                  id="create-case-incident-type-error"
                  className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
                  role="alert"
                  data-testid="create-case-incident-type-error"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0 text-critical"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{errors.incident_type.message}</span>
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="create-case-affected-systems"
              className="block text-small font-semibold uppercase tracking-wide text-primary"
            >
              Systèmes concernés *
            </label>
            <Input
              id="create-case-affected-systems"
              type="text"
              disabled={isPending}
              aria-invalid={errors.affected_systems ? 'true' : 'false'}
              aria-describedby={
                errors.affected_systems ? 'create-case-affected-systems-error' : undefined
              }
              placeholder="ex. Active Directory DS, Serveurs de fichiers, Postes VIP"
              {...register('affected_systems')}
            />
            {errors.affected_systems && (
              <p
                id="create-case-affected-systems-error"
                className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
                role="alert"
                data-testid="create-case-affected-systems-error"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0 text-critical"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{errors.affected_systems.message}</span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="create-case-description"
              className="block text-small font-semibold uppercase tracking-wide text-primary"
            >
              Description factuelle *
            </label>
            <Textarea
              id="create-case-description"
              rows={4}
              disabled={isPending}
              aria-invalid={errors.description ? 'true' : 'false'}
              aria-describedby={errors.description ? 'create-case-description-error' : undefined}
              placeholder="Décrivez les premiers faits constatés, l'étendue de la compromission et les actions immédiates entreprises..."
              className="resize-none"
              {...register('description')}
            />
            {errors.description && (
              <p
                id="create-case-description-error"
                className="mt-1 flex items-center gap-1.5 rounded-sm border border-critical/60 bg-canvas px-2.5 py-1 text-small text-primary"
                role="alert"
                data-testid="create-case-description-error"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0 text-critical"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{errors.description.message}</span>
              </p>
            )}
          </div>

          <DialogFooter className="border-t border-subtle pt-4">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isPending}
              data-testid="create-case-cancel-button"
            >
              Annuler
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isPending}
              data-testid="create-case-submit-button"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} aria-hidden="true" />
                  <span>Création en cours...</span>
                </>
              ) : (
                <span>Créer le dossier</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
