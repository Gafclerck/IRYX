import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { IRIX_SCREENSHOTS } from '../../../assets/screenshots'
import { Button } from '../../../components/ui'
import { ScreenshotFrame } from './ScreenshotFrame'

export interface LandingHeroProps {
  readonly isAuthenticated: boolean
}

export function LandingHero({ isAuthenticated }: LandingHeroProps) {
  return (
    <section
      id="haut"
      className="border-b border-subtle bg-canvas py-14 sm:py-20 lg:py-24"
      data-testid="landing-hero"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-5 lg:col-span-6">
            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-primary sm:text-4xl lg:text-[40px] lg:leading-[1.15]">
              Accélérez l&apos;analyse de vos preuves numériques grâce à des agents IA supervisés.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-secondary sm:text-lg">
              IRYX orchestre des agents IA pour inspecter vos artefacts (EVTX, registre, Prefetch,
              RAM), corréler les faits et produire des rapports vérifiés sous votre contrôle.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button asChild variant="primary" size="lg">
                <Link to={isAuthenticated ? '/cases' : '/register'} data-testid="hero-cta-register">
                  <span>{isAuthenticated ? 'Mon espace' : 'Créer un compte'}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </Button>

              <Button asChild variant="outline" size="lg">
                <Link to={isAuthenticated ? '/cases' : '/login'} data-testid="hero-cta-app">
                  <span>{isAuthenticated ? 'Ouvrir mes dossiers' : 'Se connecter'}</span>
                </Link>
              </Button>
            </div>
          </div>

          <div className="mx-auto w-full max-w-lg lg:col-span-6 lg:ml-auto lg:mr-0">
            <ScreenshotFrame asset={IRIX_SCREENSHOTS.dashboardCases} priority showCaption={false} />
          </div>
        </div>
      </div>
    </section>
  )
}
