import { hasAuthSession } from '../api/auth-memory'
import {
  AgenticWorkflowSection,
  FeaturesShowcaseSection,
  LandingFooterAndCta,
  LandingHero,
  LandingNavbar,
  SecurityArchitectureSection,
} from '../features/landing'

export function LandingPage() {
  const isAuthenticated = hasAuthSession()

  return (
    <div className="min-h-screen bg-canvas text-primary" data-testid="landing-page">
      <LandingNavbar isAuthenticated={isAuthenticated} />

      <main>
        <LandingHero isAuthenticated={isAuthenticated} />
        <AgenticWorkflowSection />
        <FeaturesShowcaseSection />
        <SecurityArchitectureSection />
      </main>

      <LandingFooterAndCta isAuthenticated={isAuthenticated} />
    </div>
  )
}
