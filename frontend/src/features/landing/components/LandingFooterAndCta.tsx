import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Button } from '../../../components/ui'
import { useThemeLogo } from '../../theme'
import { LANDING_NAV_ITEMS } from '../data/landingData'

export interface LandingFooterAndCtaProps {
  readonly isAuthenticated: boolean
}

export function LandingFooterAndCta({ isAuthenticated }: LandingFooterAndCtaProps) {
  const footerLogo = useThemeLogo('footer')

  return (
    <>
      <section className="border-b border-subtle bg-canvas py-20" data-testid="landing-final-cta">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 rounded-lg border border-subtle bg-surface p-8 sm:p-10 lg:flex-row lg:items-center">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
                Prêt à lancer une enquête ?
              </h2>
              <p className="text-body text-secondary">
                Accédez directement à la plateforme en quelques secondes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="primary" size="lg">
                <Link to={isAuthenticated ? '/cases' : '/register'}>
                  <span>{isAuthenticated ? 'Mon espace' : 'Créer un compte'}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </Button>

              <Button asChild variant="outline" size="lg">
                <Link to={isAuthenticated ? '/cases' : '/login'}>
                  <span>{isAuthenticated ? 'Mes dossiers' : 'Se connecter'}</span>
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-surface py-12 text-secondary" data-testid="landing-footer">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 border-b border-subtle pb-10 md:grid-cols-12">
            <div className="space-y-4 md:col-span-5">
              <img
                src={footerLogo.src}
                alt={footerLogo.alt}
                className="h-8 w-auto object-contain"
              />
              <p className="max-w-md text-body leading-relaxed text-secondary">
                Plateforme d&apos;investigation numérique (DFIR) et d&apos;analyse de fraudes
                orchestrée par agents IA spécialisés, avec vérification déterministe et supervision
                humaine.
              </p>
            </div>

            <div className="space-y-3 md:col-span-3">
              <h3 className="font-display text-small font-semibold uppercase tracking-wider text-primary">
                Navigation
              </h3>
              <ul className="space-y-2">
                {LANDING_NAV_ITEMS.map((item) => (
                  <li key={item.href}>
                    {item.isRoute ? (
                      <Link
                        to={item.href}
                        className="text-body font-medium text-primary transition-colors duration-fast hover:text-primary-text"
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <a
                        href={item.href}
                        className="text-body font-medium text-primary transition-colors duration-fast hover:text-primary-text"
                      >
                        {item.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 md:col-span-4">
              <h3 className="font-display text-small font-semibold uppercase tracking-wider text-primary">
                Accès rapide
              </h3>
              <ul className="space-y-2">
                <li>
                  <Link
                    to={isAuthenticated ? '/cases' : '/register'}
                    className="text-body font-medium text-primary transition-colors duration-fast hover:text-primary-text"
                  >
                    {isAuthenticated ? 'Mon espace' : 'Créer un compte'}
                  </Link>
                </li>
                <li>
                  <Link
                    to={isAuthenticated ? '/cases' : '/login'}
                    className="text-body font-medium text-primary transition-colors duration-fast hover:text-primary-text"
                  >
                    {isAuthenticated ? 'Mes dossiers' : 'Connexion à la plateforme'}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-3 pt-6 text-small text-secondary sm:flex-row sm:items-center">
            <p>IRYX. Tous droits réservés.</p>
            <p className="font-mono">Architecture Evidence-First · Human-in-the-Loop</p>
          </div>
        </div>
      </footer>
    </>
  )
}
