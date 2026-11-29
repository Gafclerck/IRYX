import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import { IRIX_LOGO_ASSETS } from '../../../assets/logos'
import { Button } from '../../../components/ui'
import { LANDING_NAV_ITEMS } from '../data/landingData'

export interface LandingNavbarProps {
  readonly isAuthenticated: boolean
  readonly onOpenDemoModal: () => void
}

export function LandingNavbar({ isAuthenticated, onOpenDemoModal }: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const logo = IRIX_LOGO_ASSETS.signaturePeriwinkle

  return (
    <header className="sticky top-0 z-40 border-b border-subtle bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          href="#haut"
          className="flex shrink-0 items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          aria-label="IRYX, retour en haut de page"
        >
          <img
            src={logo.src}
            alt={logo.alt}
            className="h-8 w-auto object-contain"
            data-testid="landing-navbar-logo"
          />
        </a>

        <nav
          aria-label="Navigation principale de la vitrine"
          className="hidden lg:flex lg:items-center lg:gap-6"
        >
          {LANDING_NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-sm text-body font-semibold text-secondary transition-colors duration-fast hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {isAuthenticated ? (
            <Button asChild variant="primary" size="md">
              <Link to="/cases">
                <span>Accéder à mon espace</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="md">
                <Link to="/login">Se connecter</Link>
              </Button>
              <Button variant="outline" size="md" onClick={onOpenDemoModal}>
                Demander une démo
              </Button>
              <Button asChild variant="primary" size="md">
                <Link to="/register">Créer une organisation</Link>
              </Button>
            </>
          )}
        </div>

        <Button
          variant="outline"
          size="icon"
          className="md:hidden"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="landing-mobile-menu"
          aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          )}
        </Button>
      </div>

      {mobileMenuOpen && (
        <div
          id="landing-mobile-menu"
          className="border-t border-subtle bg-surface px-4 py-4 md:hidden"
        >
          <nav aria-label="Navigation mobile" className="flex flex-col gap-2">
            {LANDING_NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 text-body font-semibold text-secondary hover:bg-raised hover:text-primary"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-subtle pt-4">
            {isAuthenticated ? (
              <Button asChild variant="primary" size="md" className="w-full">
                <Link to="/cases">Accéder à mon espace</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="primary" size="md" className="w-full">
                  <Link to="/register">Créer une organisation</Link>
                </Button>
                <Button asChild variant="outline" size="md" className="w-full">
                  <Link to="/login">Tester l'application</Link>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="w-full"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    onOpenDemoModal()
                  }}
                >
                  Demander une démo
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
