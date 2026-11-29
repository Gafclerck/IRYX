import { useState } from 'react'
import { hasAuthSession } from '../api/auth-memory'
import {
  AgenticWorkflowSection,
  DemoRequestDialog,
  DemoShowcaseSection,
  FeaturesShowcaseSection,
  LandingFooterAndCta,
  LandingHero,
  LandingNavbar,
  PricingAndBusinessModelSection,
  ProblemAndPersonasSection,
  RoadmapSection,
  SecurityArchitectureSection,
} from '../features/landing'

export function LandingPage() {
  const [demoDialogOpen, setDemoDialogOpen] = useState(false)
  const isAuthenticated = hasAuthSession()

  const handleOpenDemoModal = () => {
    setDemoDialogOpen(true)
  }

  return (
    <div className="min-h-screen bg-canvas text-primary" data-testid="landing-page">
      <LandingNavbar isAuthenticated={isAuthenticated} onOpenDemoModal={handleOpenDemoModal} />

      <main>
        <LandingHero isAuthenticated={isAuthenticated} />
        <ProblemAndPersonasSection />
        <AgenticWorkflowSection />
        <FeaturesShowcaseSection />
        <DemoShowcaseSection
          isAuthenticated={isAuthenticated}
          onOpenDemoModal={handleOpenDemoModal}
        />
        <SecurityArchitectureSection />
        <PricingAndBusinessModelSection
          isAuthenticated={isAuthenticated}
          onOpenDemoModal={handleOpenDemoModal}
        />
        <RoadmapSection />
      </main>

      <LandingFooterAndCta
        isAuthenticated={isAuthenticated}
        onOpenDemoModal={handleOpenDemoModal}
      />

      <DemoRequestDialog open={demoDialogOpen} onOpenChange={setDemoDialogOpen} />
    </div>
  )
}
