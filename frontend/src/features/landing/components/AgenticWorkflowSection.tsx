import { Card, CardContent } from '../../../components/ui'
import { WORKFLOW_STEPS } from '../data/landingData'
import { Reveal } from './Reveal'

export function AgenticWorkflowSection() {
  return (
    <section
      id="fonctionnement"
      className="border-b border-subtle bg-surface/50 py-20 sm:py-24"
      data-testid="landing-agentic-section"
    >
      <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
              De la preuve au rapport en 3 étapes
            </h2>
            <p className="text-body text-secondary sm:text-base">
              L&apos;IA accélère l&apos;analyse, l&apos;humain arbitre chaque décision clé.
            </p>
          </div>
        </Reveal>

        <div className="grid gap-6 md:grid-cols-3">
          {WORKFLOW_STEPS.map((step, index) => (
            <Reveal key={step.stepNumber} delayMs={index * 70}>
              <Card className="h-full bg-surface transition-colors duration-base hover:border-primary-text/50">
                <CardContent className="space-y-3 p-6">
                  <span className="inline-block font-mono text-small font-semibold text-primary-text">
                    {step.stepNumber}
                  </span>
                  <h3 className="font-display text-h2 text-primary">{step.title}</h3>
                  <p className="text-body leading-relaxed text-secondary">{step.description}</p>
                </CardContent>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
