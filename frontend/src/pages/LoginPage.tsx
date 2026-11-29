import { Link } from 'react-router-dom'
import { IRIX_LOGO_ASSETS } from '../assets/logos'
import { Card, CardContent } from '../components/ui'
import { LoginForm } from '../features/auth/components/LoginForm'

export function LoginPage() {
  const logo = IRIX_LOGO_ASSETS.signaturePeriwinkle

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-primary">
      <Card className="w-full max-w-md border-subtle bg-surface" data-testid="login-card">
        <CardContent className="space-y-6 p-8">
          <div className="flex flex-col items-center space-y-3 text-center">
            <Link
              to="/"
              aria-label="Retour à l'accueil IRYX"
              className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <img
                src={logo.src}
                alt={logo.alt}
                className="h-12 w-auto object-contain"
                data-testid="login-logo"
              />
            </Link>
            <p className="text-small font-semibold uppercase tracking-widest text-secondary">
              Plateforme d'investigation numérique
            </p>
            <h2 className="font-display text-h1 text-primary pt-1">Connexion</h2>
          </div>

          <LoginForm />
        </CardContent>
      </Card>
    </main>
  )
}
