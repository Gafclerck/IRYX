import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Cpu, Play } from 'lucide-react'
import { IRIX_SCREENSHOTS } from '../../../assets/screenshots'
import { Badge, Button } from '../../../components/ui'
import { HERO_REASSURANCE_TAGS } from '../data/landingData'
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
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-6">
            <Badge variant="agent" className="px-3 py-1">
              <Cpu className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Plateforme DFIR &amp; Analyse de Fraudes par IA Agentique</span>
            </Badge>

            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-primary sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
              Accélérez et fiabilisez l&apos;analyse de vos preuves numériques.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-secondary sm:text-lg">
              IRYX ingère et scelle vos preuves numériques (EVTX, Registre, Prefetch, RAM),
              orchestre des agents d&apos;investigation spécialisés et vérifie chaque constat de
              manière déterministe, sous supervision humaine.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild variant="primary" size="lg">
                <Link to={isAuthenticated ? '/cases' : '/register'} data-testid="hero-cta-register">
                  <span>
                    {isAuthenticated ? 'Ouvrir mes dossiers' : 'Créer un compte organisation'}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </Button>

              <Button asChild variant="outline" size="lg">
                <Link to={isAuthenticated ? '/cases' : '/login'} data-testid="hero-cta-app">
                  <span>Tester l&apos;application</span>
                </Link>
              </Button>

              <Button asChild variant="ghost" size="lg">
                <a href="#demonstration" data-testid="hero-cta-demo">
                  <Play
                    className="h-4 w-4 text-primary-text"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>Consulter la démonstration</span>
                </a>
              </Button>
            </div>

            <ul
              aria-label="Garanties techniques principales"
              className="grid grid-cols-1 gap-2.5 border-t border-subtle pt-6 sm:grid-cols-2"
            >
              {HERO_REASSURANCE_TAGS.map((tag) => (
                <li
                  key={tag}
                  className="flex items-center gap-2 font-mono text-small text-secondary"
                >
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-success"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{tag}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <ScreenshotFrame asset={IRIX_SCREENSHOTS.dashboardCases} priority showCaption />
          </div>
        </div>
      </div>
    </section>
  )
}
