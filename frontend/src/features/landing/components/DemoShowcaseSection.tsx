import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, Play } from 'lucide-react'
import { IRIX_SCREENSHOTS } from '../../../assets/screenshots'
import { Badge, Button, Card, CardContent } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import { DEMO_WALKTHROUGH_STEPS } from '../data/landingData'
import { ScreenshotFrame } from './ScreenshotFrame'

export interface DemoShowcaseSectionProps {
  readonly isAuthenticated: boolean
  readonly onOpenDemoModal: () => void
}

export function DemoShowcaseSection({
  isAuthenticated,
  onOpenDemoModal,
}: DemoShowcaseSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const activeStep = DEMO_WALKTHROUGH_STEPS[activeIndex] ?? DEMO_WALKTHROUGH_STEPS[0]

  if (!activeStep) {
    return null
  }

  const actorBadgeVariant =
    activeStep.actorKind === 'agent'
      ? 'agent'
      : activeStep.actorKind === 'gate'
        ? 'warning'
        : 'primary'

  return (
    <section
      id="demonstration"
      className="border-b border-subtle bg-canvas py-16 sm:py-20"
      data-testid="landing-demo-section"
    >
      <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-small font-semibold uppercase tracking-widest text-warning">
              Démonstration interactive
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
              Parcourez une investigation complète sur un incident ransomware
            </h2>
            <p className="text-body leading-relaxed text-secondary sm:text-base">
              Scénario de référence : Banque Atlantique DFIR, compromission d&apos;un contrôleur
              Active Directory analysée à partir de journaux EVTX, Prefetch et mémoire RAM.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="primary" size="md">
              <Link to={isAuthenticated ? '/cases' : '/login'}>
                <span>Tester dans l&apos;application</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="outline" size="md" onClick={onOpenDemoModal}>
              <Play className="h-4 w-4 text-primary-text" strokeWidth={1.5} aria-hidden="true" />
              <span>Planifier une démo guidée</span>
            </Button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div
            role="tablist"
            aria-label="Étapes de la démonstration IRYX"
            className="flex flex-col gap-2 lg:col-span-4"
          >
            {DEMO_WALKTHROUGH_STEPS.map((step, index) => {
              const isSelected = index === activeIndex
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-md border px-4 py-3 text-left transition-colors duration-fast',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
                    isSelected
                      ? 'border-primary-text bg-surface text-primary'
                      : 'border-subtle bg-canvas text-secondary hover:bg-surface hover:text-primary',
                  )}
                >
                  <div className="min-w-0 space-y-1">
                    <span className="block font-mono text-small uppercase tracking-wider text-primary-text">
                      {step.stepLabel}
                    </span>
                    <span className="block truncate text-body font-semibold text-primary">
                      {step.title}
                    </span>
                  </div>
                  <ChevronRight
                    className={cn(
                      'h-4 w-4 shrink-0 transition-transform duration-fast',
                      isSelected ? 'text-primary-text' : 'text-secondary',
                    )}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>

          <Card className="bg-surface lg:col-span-8">
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-4">
                <div className="space-y-1">
                  <p className="font-mono text-small text-secondary">{activeStep.stepLabel}</p>
                  <h3 className="font-display text-h2 text-primary">{activeStep.title}</h3>
                </div>
                <Badge variant={actorBadgeVariant}>{activeStep.actorLabel}</Badge>
              </div>

              <p className="text-body leading-relaxed text-secondary">{activeStep.summary}</p>

              <div className="rounded-md border border-subtle bg-canvas p-4">
                <p className="mb-2 font-mono text-small font-semibold uppercase tracking-wider text-secondary">
                  {activeStep.technicalPreviewTitle}
                </p>
                <div className="space-y-1.5 overflow-x-auto">
                  {activeStep.technicalLines.map((line) => (
                    <pre
                      key={line}
                      className="font-mono text-small leading-relaxed text-primary whitespace-pre"
                    >
                      {line}
                    </pre>
                  ))}
                </div>
              </div>

              <ScreenshotFrame asset={IRIX_SCREENSHOTS[activeStep.screenshotKey]} showCaption />
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}
