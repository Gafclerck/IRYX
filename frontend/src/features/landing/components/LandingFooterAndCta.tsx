import { Link } from 'react-router-dom'
import { ArrowRight, Play } from 'lucide-react'
import { IRIX_LOGO_ASSETS } from '../../../assets/logos'
import { Button } from '../../../components/ui'
import { LANDING_NAV_ITEMS } from '../data/landingData'

export interface LandingFooterAndCtaProps {
  readonly isAuthenticated: boolean
  readonly onOpenDemoModal: () => void
}

export function LandingFooterAndCta({
  isAuthenticated,
  onOpenDemoModal,
}: LandingFooterAndCtaProps) {
  const footerLogo = IRIX_LOGO_ASSETS.signatureStorm

  return (
    <>
      <section
        className="border-b border-subtle bg-canvas py-16 sm:py-20"
        data-testid="landing-final-cta"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-subtle bg-surface p-8 sm:p-12">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-3">
                <p className="font-mono text-small font-semibold uppercase tracking-widest text-primary-text">
                  Démarrer avec IRYX
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
                  Prêt à structurer votre prochaine investigation ?
                </h2>
                <p className="text-body leading-relaxed text-secondary sm:text-base">
                  Créez l&apos;espace de votre organisation, accédez directement à
                  l&apos;application ou demandez une démonstration adaptée à votre environnement.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button asChild variant="primary" size="lg">
                  <Link to={isAuthenticated ? '/cases' : '/register'}>
                    <span>
                      {isAuthenticated ? 'Accéder aux dossiers' : 'Créer un compte organisation'}
                    </span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </Button>

                <Button asChild variant="outline" size="lg">
                  <Link to={isAuthenticated ? '/cases' : '/login'}>
                    <span>Tester l&apos;application</span>
                  </Link>
                </Button>

                <Button variant="secondary" size="lg" onClick={onOpenDemoModal}>
                  <Play
                    className="h-4 w-4 text-primary-text"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>Demander une démo</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-surface py-12 text-secondary" data-testid="landing-footer">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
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
                    <a
                      href={item.href}
                      className="text-body text-secondary transition-colors duration-fast hover:text-primary"
                    >
                      {item.label}
                    </a>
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
                    to="/register"
                    className="text-body text-secondary transition-colors duration-fast hover:text-primary"
                  >
                    Créer un compte organisation
                  </Link>
                </li>
                <li>
                  <Link
                    to="/login"
                    className="text-body text-secondary transition-colors duration-fast hover:text-primary"
                  >
                    Connexion à la plateforme
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenDemoModal}
                    className="text-body text-secondary transition-colors duration-fast hover:text-primary"
                  >
                    Solliciter une démonstration
                  </button>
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
