import { Activity, CheckCircle2, Fingerprint, Terminal } from 'lucide-react'
import { Card, CardContent } from '../../../components/ui'
import { SECURITY_PILLARS } from '../data/landingData'
import { Reveal } from './Reveal'

const PILLAR_ICONS = [Fingerprint, Terminal, CheckCircle2, Activity] as const

export function SecurityArchitectureSection() {
  return (
    <section
      id="securite"
      className="border-b border-subtle bg-surface/50 py-20 sm:py-24"
      data-testid="landing-security-section"
    >
      <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
              Intégrité et maîtrise par construction
            </h2>
          </div>
        </Reveal>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {SECURITY_PILLARS.map((pillar, index) => {
            const Icon = PILLAR_ICONS[index] ?? Fingerprint
            return (
              <Reveal key={pillar.title} delayMs={index * 60}>
                <Card className="h-full bg-surface transition-colors duration-base hover:border-primary-text/50">
                  <CardContent className="space-y-3 p-6">
                    <Icon
                      className="h-5 w-5 text-primary-text"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-h3 text-primary">{pillar.title}</h3>
                    <p className="text-body leading-relaxed text-secondary">{pillar.description}</p>
                  </CardContent>
                </Card>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
