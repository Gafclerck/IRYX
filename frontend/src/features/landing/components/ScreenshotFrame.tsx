import type { IrixScreenshotAsset } from '../../../assets/screenshots'
import { cn } from '../../../lib/cn'

export interface ScreenshotFrameProps {
  readonly asset: IrixScreenshotAsset
  readonly priority?: boolean
  readonly className?: string
  readonly showCaption?: boolean
}

export function ScreenshotFrame({
  asset,
  priority = false,
  className,
  showCaption = false,
}: ScreenshotFrameProps) {
  return (
    <figure className={cn('overflow-hidden rounded-lg border border-subtle bg-surface', className)}>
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
