import type { IrixScreenshotAsset } from '../../../assets/screenshots'
import { cn } from '../../../lib/cn'

export interface ScreenshotFrameProps {
  readonly asset: IrixScreenshotAsset
  readonly priority?: boolean
  readonly className?: string
  readonly showCaption?: boolean
}

/**
 * Cadre de présentation uniforme pour les captures d'écran de l'application IRYX.
 * Utilise uniquement les surfaces V1 (bg-surface, bg-raised, border-subtle) sans ombre portée.
 */
export function ScreenshotFrame({
  asset,
  priority = false,
  className,
  showCaption = true,
}: ScreenshotFrameProps) {
  return (
    <figure className={cn('overflow-hidden rounded-lg border border-subtle bg-surface', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-subtle bg-raised px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-control/60" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-control/40" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-control/30" aria-hidden="true" />
          <span className="ml-2 truncate font-mono text-small text-secondary">
            {asset.routeLabel}
          </span>
        </div>
        <span className="shrink-0 rounded-sm border border-subtle bg-canvas px-2 py-0.5 font-mono text-small text-primary-text">
          {asset.title}
        </span>
      </div>

      <div className="bg-canvas">
        <img
          src={asset.src}
          alt={asset.alt}
          loading={priority ? 'eager' : 'lazy'}
          className="block h-auto w-full object-cover object-top"
        />
      </div>

      {showCaption && (
        <figcaption className="border-t border-subtle bg-surface px-4 py-2.5 text-small text-secondary">
          {asset.caption}
        </figcaption>
      )}
    </figure>
  )
}
