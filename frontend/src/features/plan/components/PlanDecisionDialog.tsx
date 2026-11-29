import { useEffect, useRef, useState } from 'react'
import { Ban, CheckCircle2, ListChecks } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/Dialog'
import { Textarea } from '../../../components/ui/Textarea'
import { rejectionReasonSchema } from '../schemas/planDecisionSchema'

export type PlanDecisionDialogKind = 'approve' | 'modify' | 'reject'

export interface PlanDecisionDialogProps {
  readonly kind: PlanDecisionDialogKind
  readonly stepCount: number
  readonly initialReason?: string | null
  readonly isSubmitting: boolean
  readonly onCancel: () => void
  readonly onConfirm: (reason?: string) => void
}

const TITLES: Record<PlanDecisionDialogKind, string> = {
  approve: 'Confirmer la validation du plan',
  modify: 'Confirmer le plan modifié',
  reject: 'Confirmer le refus du plan',
}

const CONFIRM_LABELS: Record<PlanDecisionDialogKind, string> = {
  approve: 'Confirmer la validation',
  modify: 'Confirmer le plan modifié',
  reject: 'Confirmer le refus',
}

/**
 * Dialogue de confirmation explicite obligatoire avant toute soumission H1 sur Radix Dialog (Story 13.2).
 */
export function PlanDecisionDialog({
  kind,
  stepCount,
  initialReason = '',
  isSubmitting,
  onCancel,
  onConfirm,
}: PlanDecisionDialogProps) {
  const [reason, setReason] = useState(initialReason ?? '')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSubmitting, onCancel])

  const summary =
    kind === 'reject'
      ? stepCount > 1
        ? `${stepCount} étapes proposées ne seront pas validées.`
        : `${stepCount} étape proposée ne sera pas validée.`
      : stepCount > 1
        ? `${stepCount} étapes retenues seront soumises à la porte H1.`
        : `${stepCount} étape retenue sera soumise à la porte H1.`

  const handleConfirm = () => {
    if (isSubmitting) return

    if (kind === 'reject') {
      const parsed = rejectionReasonSchema.safeParse(reason)
      if (!parsed.success) {
        setReasonError(parsed.error.issues[0]?.message ?? 'Le motif du refus est obligatoire.')
        return
      }
      setReasonError(null)
      onConfirm(parsed.data)
      return
    }

    onConfirm()
  }

  const Icon = kind === 'reject' ? Ban : kind === 'modify' ? ListChecks : CheckCircle2

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onCancel()
      }}
    >
      <DialogContent
        hideCloseButton
        data-testid="plan-decision-dialog"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          if (kind === 'reject') {
            textareaRef.current?.focus()
          } else {
            confirmRef.current?.focus()
          }
        }}
        onEscapeKeyDown={(event) => {
          if (isSubmitting) event.preventDefault()
        }}
        onPointerDownOutside={(event) => {
          if (isSubmitting) event.preventDefault()
        }}
      >
        <DialogHeader className="flex flex-row items-start gap-3">
          <Icon
            className={
              kind === 'reject'
                ? 'mt-0.5 h-6 w-6 shrink-0 text-critical'
                : 'mt-0.5 h-6 w-6 shrink-0 text-warning'
            }
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <DialogTitle id="plan-decision-dialog-title" className="uppercase tracking-wide">
              {TITLES[kind]}
            </DialogTitle>
            <DialogDescription data-testid="plan-confirmation-summary">
              {summary}
            </DialogDescription>
            <p className="text-small font-semibold uppercase tracking-wider text-warning">
              Confirmation explicite requise
            </p>
          </div>
        </DialogHeader>

        {kind === 'reject' && (
          <div className="space-y-2">
            <label htmlFor="plan-reject-reason" className="block text-body-strong text-primary">
              Motif du refus (obligatoire)
            </label>
            <Textarea
              id="plan-reject-reason"
              ref={textareaRef}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value)
                if (reasonError) setReasonError(null)
              }}
              disabled={isSubmitting}
              rows={4}
              maxLength={2000}
              aria-invalid={reasonError !== null}
              aria-describedby={reasonError ? 'plan-reject-reason-error' : undefined}
              data-testid="plan-reject-reason"
              placeholder="Indiquez le motif du refus"
            />
            {reasonError && (
              <p
                id="plan-reject-reason-error"
                role="alert"
                className="rounded-sm border border-critical bg-canvas px-2.5 py-1.5 text-small font-semibold text-primary"
                data-testid="plan-reject-reason-error"
              >
                {reasonError}
              </p>
            )}
          </div>
        )}

        <DialogFooter className="border-t border-subtle pt-4">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onCancel}
            disabled={isSubmitting}
            data-testid="plan-decision-cancel"
          >
            Annuler
          </Button>
          <Button
            type="button"
            ref={confirmRef}
            variant={kind === 'reject' ? 'danger' : 'primary'}
            size="md"
            onClick={handleConfirm}
            disabled={isSubmitting}
            data-testid="plan-decision-confirm"
          >
            {isSubmitting ? 'Envoi en cours...' : CONFIRM_LABELS[kind]}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
