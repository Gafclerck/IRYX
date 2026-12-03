import { Link } from 'react-router-dom'
import { Card, CardContent } from '../components/ui/Card'
import { RegisterForm } from '../features/auth/components/RegisterForm'
import { ThemeToggle, useThemeLogo } from '../features/theme'

export function RegisterPage() {
  const logo = useThemeLogo('brand')

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-primary">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-md border-subtle bg-surface" data-testid="register-card">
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
                className="h-11 w-auto object-contain"
                data-testid="register-logo"
              />
            </Link>
            <h1 className="font-display text-h1 text-primary">Créer un compte</h1>
          </div>

          <RegisterForm />
        </CardContent>
      </Card>
    </main>
  )
}
