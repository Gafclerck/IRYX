import { Activity, Database, Fingerprint, Terminal } from 'lucide-react'
import { Badge, Card, CardContent } from '../../../components/ui'
import { SECURITY_PILLARS } from '../data/landingData'

const PILLAR_ICONS = [Fingerprint, Terminal, Database, Activity] as const

export function SecurityArchitectureSection() {
  return (
    <section
      id="securite"
      className="border-b border-subtle bg-surface/40 py-16 sm:py-20"
      data-testid="landing-security-section"
    >
      <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl space-y-3">
          <p className="font-mono text-small font-semibold uppercase tracking-widest text-primary-text">
            Sécurité &amp; Souveraineté
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
            Conçue pour les environnements bancaires, critiques et réglementés
          </h2>
          <p className="text-body leading-relaxed text-secondary sm:text-base">
            L&apos;architecture d&apos;IRYX protège vos artefacts bruts par construction : aucun
            envoi non autorisé, aucune modification de preuve et traçabilité intégrale.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SECURITY_PILLARS.map((pillar, index) => {
            const Icon = PILLAR_ICONS[index] ?? Fingerprint
            return (
              <Card key={pillar.title} className="bg-surface">
                <CardContent className="flex h-full flex-col gap-4 p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-subtle bg-canvas">
                      <Icon
                        className="h-4 w-4 text-primary-text"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </div>
                    <Badge variant="outline" className="font-mono">
                      {pillar.tag}
                    </Badge>
                  </div>
                  <h3 className="font-display text-h3 text-primary">{pillar.title}</h3>
                  <p className="text-body leading-relaxed text-secondary">{pillar.description}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </section>
  )
}
