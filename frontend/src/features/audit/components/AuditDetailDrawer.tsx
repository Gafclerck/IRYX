import { useEffect, useRef } from 'react'
import { ScrollText } from 'lucide-react'
import { Sha256Hash } from '../../../components/common/Sha256Hash'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import { Badge } from '../../../components/ui/Badge'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../../../components/ui/Sheet'
import type { AuditEventOut } from '../types'

export interface AuditDetailDrawerProps {
  readonly event: AuditEventOut | null
  readonly isOpen: boolean
  readonly onClose: () => void
  readonly onRestoreFocus?: () => void
}

/**
 * Tiroir latéral Radix Sheet d'inspection en lecture seule d'un événement d'audit (Story 15.1).
 * Affiche l'empreinte SHA-256 complète et le JSON `details` en JetBrains Mono.
 */
export function AuditDetailDrawer({
  event,
  isOpen,
  onClose,
  onRestoreFocus,
}: AuditDetailDrawerProps) {
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (wasOpenRef.current && !isOpen) {
      onRestoreFocus?.()
    }
    wasOpenRef.current = isOpen
  }, [isOpen, onRestoreFocus])

  const formattedDetails = JSON.stringify(event?.details ?? {}, null, 2)

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <SheetContent
        side="right"
        closeLabel="Fermer le détail d'audit"
        data-testid="audit-detail-drawer"
        onCloseAutoFocus={(autoFocusEvent) => {
          if (onRestoreFocus) {
            autoFocusEvent.preventDefault()
            onRestoreFocus()
          }
        }}
      >
        <SheetHeader>
          <div className="flex items-center gap-2">
            <ScrollText
              className="h-5 w-5 text-primary-text"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <SheetTitle>Détail de l’événement d’audit</SheetTitle>
          </div>
          <SheetDescription>
            Enregistrement cryptographique scellé en lecture seule.
          </SheetDescription>
        </SheetHeader>

        {event && (
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <dl className="grid gap-3 rounded-lg border border-subtle bg-canvas p-4 text-body">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-small font-semibold text-secondary">Identifiant</dt>
                <dd className="font-mono text-mono text-primary" data-testid="audit-drawer-id">
                  {event.id}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-small font-semibold text-secondary">Horodatage UTC</dt>
                <dd>
                  <UtcTimestamp value={event.created_at} showSeconds />
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-small font-semibold text-secondary">Action</dt>
                <dd>
                  <Badge variant="outline" className="font-mono text-mono">
                    {event.action}
                  </Badge>
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-small font-semibold text-secondary">Acteur</dt>
                <dd className="break-all text-primary">{event.actor_id ?? 'Système'}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-small font-semibold text-secondary">Cible</dt>
                <dd className="font-mono text-mono text-primary">
                  {event.target_type} / {event.target_id}
                </dd>
              </div>
            </dl>

            <section className="space-y-2" aria-labelledby="audit-drawer-hash-label">
              <h3
                id="audit-drawer-hash-label"
                className="text-small font-semibold uppercase tracking-wide text-secondary"
              >
                Empreinte payload SHA-256
              </h3>
              <div className="rounded-lg border border-subtle bg-canvas p-3">
                <Sha256Hash
                  hash={event.payload_hash}
                  truncate={false}
                  showCopyText
                  copyButtonTestId="audit-drawer-copy-hash"
                  data-testid="audit-drawer-hash"
                />
              </div>
            </section>

            <section className="space-y-2" aria-labelledby="audit-drawer-json-label">
              <h3
                id="audit-drawer-json-label"
                className="text-small font-semibold uppercase tracking-wide text-secondary"
              >
                Détails JSON scellés
              </h3>
              <pre
                data-testid="audit-drawer-details-json"
                className="max-h-96 overflow-auto rounded-lg border border-subtle bg-canvas p-4 font-mono text-mono text-primary"
              >
                {formattedDetails}
              </pre>
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
