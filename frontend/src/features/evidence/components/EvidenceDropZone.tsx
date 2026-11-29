import { useState, useRef, type DragEvent, type ChangeEvent, type KeyboardEvent } from 'react'
import { UploadCloud, FileCheck2, Info, Ban } from 'lucide-react'
import { cn } from '../../../lib/cn'
import {
  ACCEPTED_EXTENSIONS,
  EVIDENCE_ACCEPTED_FORMATS_SUMMARY,
  EVIDENCE_CAPACITY_NOTE,
} from '../constants'

export interface EvidenceDropZoneProps {
  readonly onFilesSelected: (files: File[]) => void
  readonly disabled?: boolean
  readonly readOnlyMessage?: string
}

/**
 * Zone de dépôt de fichiers de preuves par glisser-déposer ou sélection explorateur (Story 13.1 / F3.1).
 * Conforme au Design System V1 (tokens sémantiques, zéro icône de verrouillage ou couleur en dur).
 */
export function EvidenceDropZone({
  onFilesSelected,
  disabled = false,
  readOnlyMessage,
}: EvidenceDropZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (disabled) {
    return (
      <div
        className="rounded-lg border border-subtle bg-surface p-6 text-center"
        data-testid="evidence-dropzone-disabled"
        aria-label="Zone de dépôt de preuves désactivée"
      >
        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-subtle bg-raised text-secondary">
            <Ban className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-small font-semibold uppercase tracking-wider text-primary">
            Accès en lecture seule
          </p>
          <p className="max-w-md text-small text-secondary">
            {readOnlyMessage ||
              'La zone de téléversement est désactivée pour votre profil sur ce dossier. Vous pouvez uniquement consulter les éléments scellés.'}
          </p>
        </div>
      </div>
    )
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(true)
  }

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(Array.from(e.dataTransfer.files))
    }
  }

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(Array.from(e.target.files))
      e.target.value = ''
    }
  }

  const handleClick = () => {
    fileInputRef.current?.click()
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      fileInputRef.current?.click()
    }
  }

  return (
    <div className="space-y-3" data-testid="evidence-dropzone-container">
      <div
        role="button"
        tabIndex={0}
        aria-label="Zone de dépôt de preuves : glissez-déposez des fichiers ou appuyez sur Entrée pour parcourir vos dossiers"
        data-testid="evidence-dropzone"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          'relative flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors duration-fast',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
          isDragOver
            ? 'border-primary-text bg-raised'
            : 'border-control bg-surface hover:border-primary-text/70 hover:bg-raised',
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXTENSIONS.join(',')}
          onChange={handleInputChange}
          className="sr-only"
          tabIndex={-1}
          data-testid="evidence-file-input"
          aria-hidden="true"
        />

        <div className="flex flex-col items-center justify-center space-y-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-subtle bg-raised text-primary-text">
            <UploadCloud className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
          </div>

          <div className="space-y-1">
            <p className="text-body font-medium text-primary">
              <span className="font-semibold text-primary-text underline underline-offset-4">
                Parcourir vos fichiers
              </span>{' '}
              ou glisser-déposer des preuves numériques ici
            </p>
            <p className="text-small text-secondary">
              Sélection multiple autorisée pour le transfert en parallèle
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-subtle bg-canvas px-2.5 py-1 text-small text-secondary">
              <FileCheck2
                className="h-3.5 w-3.5 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>Formats acceptés : {EVIDENCE_ACCEPTED_FORMATS_SUMMARY}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Mention institutionnelle et rappel d'architecture C3 */}
      <div
        className="flex items-start gap-2 rounded-md border border-subtle bg-surface p-3 text-small text-secondary"
        data-testid="evidence-capacity-note"
      >
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="font-medium text-primary">{EVIDENCE_CAPACITY_NOTE}</p>
          <p className="text-secondary">
            Tout transfert volumineux est diffusé en streaming continu (chunks de 64 Ko). En cas de
            dépassement de la capacité serveur, le rejet est notifié immédiatement.
          </p>
        </div>
      </div>
    </div>
  )
}
