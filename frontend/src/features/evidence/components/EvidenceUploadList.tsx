import { Inbox } from 'lucide-react'
import { EmptyState } from '../../../components/feedback/StateView'
import type { EvidenceUploadItem } from '../types'
import { EvidenceUploadItemRow } from './EvidenceUploadItemRow'

export interface EvidenceUploadListProps {
  readonly items: readonly EvidenceUploadItem[]
  readonly onCancel: (id: string) => void
  readonly onRetry: (id: string) => void
}

/**
 * Liste de suivi des fichiers de preuves téléversés dans la session courante (Story 13.1 / F3.1).
 */
export function EvidenceUploadList({ items, onCancel, onRetry }: EvidenceUploadListProps) {
  if (items.length === 0) {
    return (
      <EmptyState
        data-testid="evidence-empty-state"
        icon={<Inbox className="h-8 w-8 text-secondary" strokeWidth={1.5} />}
        title="Aucune preuve déposée pour ce dossier"
        description="Déposez ou sélectionnez un ou plusieurs fichiers compatibles dans la zone ci-dessus pour initier les transferts individuels."
        className="py-8"
      />
    )
  }

  return (
    <div className="space-y-3" data-testid="evidence-upload-list">
      <div className="flex items-center justify-between border-b border-subtle pb-2">
        <h3 className="text-small font-semibold uppercase tracking-wider text-secondary">
          Transferts de la session ({items.length})
        </h3>
      </div>
      <ul className="space-y-3" role="list">
        {items.map((item) => (
          <EvidenceUploadItemRow key={item.id} item={item} onCancel={onCancel} onRetry={onRetry} />
        ))}
      </ul>
    </div>
  )
}
