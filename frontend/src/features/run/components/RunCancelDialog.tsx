import { useEffect, useRef } from 'react'
import { Ban } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/Dialog'
import { CANCEL_UNAVAILABLE_NOTE } from '../constants'

export interface RunCancelDialogProps {
  readonly isSubmitting: boolean
  readonly onCancel: () => void
  readonly onConfirm: () => void
}

/**
 * Dialogue de confirmation explicite avant toute demande d'annulation sur Radix Dialog (Story 13.3).
 */
export function RunCancelDialog({ isSubmitting, onCancel, onConfirm }: RunCancelDialogProps) {
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSubmitting, onCancel])

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onCancel()
      }}
    >
      <DialogContent
        hideCloseButton
        data-testid="run-cancel-dialog"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          confirmRef.current?.focus()
        }}
        onEscapeKeyDown={(event) => {
          if (isSubmitting) event.preventDefault()
        }}
        onPointerDownOutside={(event) => {
          if (isSubmitting) event.preventDefault()
        }}
      >
        <DialogHeader className="flex flex-row items-start gap-3">
          <Ban
            className="mt-0.5 h-6 w-6 shrink-0 text-critical"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <DialogTitle id="run-cancel-dialog-title" className="uppercase tracking-wide">
              Confirmer l’annulation de la session
            </DialogTitle>
            <DialogDescription data-testid="run-cancel-summary">
              L'interruption est définitive. Aucune annulation n'est transmise sans confirmation
              explicite.
            </DialogDescription>
            <p className="text-small font-semibold uppercase tracking-wider text-warning">
              Confirmation explicite requise
            </p>
            <p className="text-small text-secondary">{CANCEL_UNAVAILABLE_NOTE}</p>
          </div>
        </DialogHeader>

        <DialogFooter className="border-t border-subtle pt-4">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onCancel}
            disabled={isSubmitting}
            data-testid="run-cancel-decline"
          >
            Annuler la demande
          </Button>
          <Button
            type="button"
            ref={confirmRef}
            variant="danger"
            size="md"
            onClick={onConfirm}
            disabled={isSubmitting}
            data-testid="run-cancel-confirm"
          >
            {isSubmitting ? 'Envoi en cours...' : 'Confirmer l’annulation'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
