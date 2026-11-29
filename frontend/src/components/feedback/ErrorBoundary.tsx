import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Exception capturée par la limite d'erreur racine sans rupture d'affichage
  }

  handleReload = (): void => {
    window.location.reload()
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div
          role="alert"
          className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6 text-primary"
        >
          <div className="w-full max-w-md rounded-lg border border-critical bg-surface p-6 text-center">
            <AlertTriangle
              className="mx-auto mb-3 h-8 w-8 text-critical"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <h1 className="font-display text-h2 text-primary">
              Une erreur inattendue est survenue
            </h1>
            <p className="mt-2 text-body text-secondary">
              L'application a rencontré un problème inattendu. Veuillez recharger la page pour
              poursuivre.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center justify-center rounded-md border border-control bg-raised px-4 py-2 text-body font-semibold text-primary transition-colors duration-fast hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                Recharger la page
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
