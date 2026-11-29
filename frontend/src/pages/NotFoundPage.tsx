import { Link } from 'react-router-dom'
import { IRIX_LOGO_ASSETS } from '../assets/logos'
import { Button, Card, CardContent } from '../components/ui'

export function NotFoundPage() {
  const symbol = IRIX_LOGO_ASSETS.symbolStorm

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6 text-primary">
      <Card className="w-full max-w-md border-subtle bg-surface">
        <CardContent className="space-y-4 p-8 text-center">
          <img
            src={symbol.src}
            alt=""
            aria-hidden="true"
            className="mx-auto h-12 w-12 object-contain opacity-80"
          />
          <h1 className="font-display text-display text-primary-text">404</h1>
          <h2 className="font-display text-h2 text-primary">Page non trouvée</h2>
          <p className="text-body text-secondary">
            La ressource demandée n'existe pas ou a été déplacée.
          </p>
          <div className="pt-2">
            <Button asChild variant="outline" size="md">
              <Link to="/">Retour à l'accueil</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
