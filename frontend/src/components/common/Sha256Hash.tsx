import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatTruncatedSha256 } from '../../lib/formatters'

export interface Sha256HashProps {
  readonly hash?: string | null
  readonly truncate?: boolean
  readonly emptyLabel?: string
  readonly copyLabel?: string
  readonly copyButtonTestId?: string
  readonly showCopyText?: boolean
  readonly className?: string
  readonly 'data-testid'?: string
}

export function Sha256Hash({
  hash,
  truncate = true,
  emptyLabel = 'En attente de scellement',
  copyLabel = "Copier l'empreinte SHA-256",
  copyButtonTestId,
  showCopyText = false,
  className,
  'data-testid': testId,
}: Sha256HashProps) {
  const [copied, setCopied] = useState(false)

  if (!hash) {
    return (
      <span data-testid={testId} className={cn('font-mono text-mono text-secondary', className)}>
        {emptyLabel}
      </span>
    )
  }

  const displayed = truncate ? formatTruncatedSha256(hash) : hash

  const handleCopy = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(hash)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      // Ignoré si le presse-papier est inaccessible
    }
  }

  return (
    <span className={cn('inline-flex items-center gap-1.5 font-mono text-mono', className)}>
      <span
        title={hash}
        data-testid={testId}
        className="font-mono text-mono break-all text-primary"
      >
        {displayed}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? 'Empreinte copiée' : copyLabel}
        title={copied ? 'Copié' : copyLabel}
        data-testid={copyButtonTestId}
        className={cn(
          'inline-flex shrink-0 items-center justify-center gap-1 rounded-sm text-secondary transition-colors duration-fast',
          showCopyText ? 'px-2 py-1 text-small' : 'h-6 w-6',
          'hover:bg-raised hover:text-primary',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        )}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-success" strokeWidth={1.5} aria-hidden="true" />
            {showCopyText && <span className="font-medium text-success">Copié !</span>}
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            {showCopyText && <span>Copier</span>}
          </>
        )}
      </button>
    </span>
  )
}
