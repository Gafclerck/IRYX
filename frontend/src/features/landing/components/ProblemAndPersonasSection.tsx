import { Activity, Building2, FileSearch, Users } from 'lucide-react'
import { Badge, Card, CardContent } from '../../../components/ui'
import { PROBLEM_METRICS, TARGET_PERSONAS } from '../data/landingData'

const PERSONA_ICONS = [Activity, FileSearch, Building2] as const

export function ProblemAndPersonasSection() {
  return (
    <section
      id="enjeux"
      className="border-b border-subtle bg-surface/40 py-16 sm:py-20"
      data-testid="landing-problem-section"
    >
      <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl space-y-3">
          <p className="font-mono text-small font-semibold uppercase tracking-widest text-primary-text">
            Pourquoi IRYX
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
            Répondre à l&apos;explosion des incidents et à la pénurie d&apos;expertise DFIR
          </h2>
          <p className="text-body leading-relaxed text-secondary sm:text-base">
            Les équipes de sécurité font face à des volumes massifs d&apos;artefacts techniques
            alors que les délais de confinement et les exigences réglementaires se resserrent.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {PROBLEM_METRICS.map((metric) => (
            <Card key={metric.value} className="flex flex-col justify-between bg-surface">
              <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
                <div className="space-y-3">
                  <p className="font-display text-3xl font-bold tracking-tight text-primary-text">
                    {metric.value}
                  </p>
                  <p className="text-body leading-relaxed text-primary">{metric.label}</p>
                </div>
                <p className="border-t border-subtle pt-3 font-mono text-small text-secondary">
                  Source : {metric.source}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="space-y-6">
          <div className="flex items-center gap-2 text-body-strong text-primary">
            <Users className="h-4 w-4 text-primary-text" strokeWidth={1.5} aria-hidden="true" />
            <span>Conçu pour les équipes qui portent la réponse à incident</span>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {TARGET_PERSONAS.map((persona, index) => {
              const Icon = PERSONA_ICONS[index] ?? Users
              return (
                <Card key={persona.roleTitle} className="bg-surface">
                  <CardContent className="flex h-full flex-col gap-4 p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-subtle bg-canvas">
                        <Icon
                          className="h-4 w-4 text-primary-text"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </div>
                      <Badge variant="outline">{persona.badge}</Badge>
                    </div>

                    <h3 className="font-display text-h2 text-primary">{persona.roleTitle}</h3>

                    <div className="space-y-2.5 text-body">
                      <p className="text-secondary">
                        <span className="font-semibold text-primary">Besoin : </span>
                        {persona.need}
                      </p>
                      <p className="text-secondary">
                        <span className="font-semibold text-primary">Exigence : </span>
                        {persona.constraint}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
