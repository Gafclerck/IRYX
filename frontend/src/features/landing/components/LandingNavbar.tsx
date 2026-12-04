import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import { Button } from '../../../components/ui'
import { ThemeToggle, useThemeLogo } from '../../theme'
import { LANDING_NAV_ITEMS } from '../data/landingData'

export interface LandingNavbarProps {
  readonly isAuthenticated: boolean
}

export function LandingNavbar({ isAuthenticated }: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const logo = useThemeLogo('brand')

  return (
    <header className="sticky top-0 z-40 border-b border-subtle bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex shrink-0 items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          aria-label="IRYX, retour à l'accueil"
        >
          <img
            src={logo.src}
            alt={logo.alt}
            className="h-8 w-auto object-contain"
            data-testid="landing-navbar-logo"
          />
        </Link>

        <nav
          aria-label="Navigation principale de la vitrine"
          className="hidden md:flex md:items-center md:gap-8"
        >
          {LANDING_NAV_ITEMS.map((item) =>
            item.isRoute ? (
              <Link
                key={item.href}
                to={item.href}
                className="rounded-none text-body font-semibold text-primary transition-colors duration-fast hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.href}
                href={item.href}
                className="rounded-none text-body font-semibold text-primary transition-colors duration-fast hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                {item.label}
              </a>
            ),
          )}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <ThemeToggle />
          {isAuthenticated ? (
            <Button asChild variant="primary" size="md">
              <Link to="/cases">
                <span>Mon espace</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="md">
                <Link to="/login">Se connecter</Link>
              </Button>
              <Button asChild variant="primary" size="md">
                <Link to="/register">Créer un compte</Link>
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <Button
            variant="outline"
            size="icon"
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
      </div>

      {mobileMenuOpen && (
        <div
          id="landing-mobile-menu"
          className="border-t border-subtle bg-surface px-4 py-4 md:hidden"
        >
          <nav aria-label="Navigation mobile" className="flex flex-col gap-2">
            {LANDING_NAV_ITEMS.map((item) =>
              item.isRoute ? (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-none px-3 py-2 text-body font-semibold text-primary hover:bg-raised hover:text-primary-text"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-none px-3 py-2 text-body font-semibold text-primary hover:bg-raised hover:text-primary-text"
                >
                  {item.label}
                </a>
              ),
            )}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-subtle pt-4">
            {isAuthenticated ? (
              <Button asChild variant="primary" size="md" className="w-full">
                <Link to="/cases">Mon espace</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="primary" size="md" className="w-full">
                  <Link to="/register">Créer un compte</Link>
                </Button>
                <Button asChild variant="outline" size="md" className="w-full">
                  <Link to="/login">Se connecter</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
