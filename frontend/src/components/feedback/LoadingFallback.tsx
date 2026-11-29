import { IRIX_LOGO_ASSETS } from '../../assets/logos'

interface LoadingFallbackProps {
  message?: string
}

export function LoadingFallback({
  message = "Chargement de l'application...",
}: LoadingFallbackProps) {
  const symbol = IRIX_LOGO_ASSETS.symbolPeriwinkle

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6 text-primary"
    >
      <img
        src={symbol.src}
        alt=""
        aria-hidden="true"
        className="h-10 w-10 animate-pulse object-contain"
      />
      <p className="mt-4 text-body font-semibold text-primary">{message}</p>
    </div>
  )
}
