import { CheckCircle2, Clock } from 'lucide-react'
import { Badge, Card, CardContent } from '../../../components/ui'
import { ROADMAP_HORIZONS } from '../data/landingData'

export function RoadmapSection() {
  return (
    <section
      id="perspectives"
      className="border-b border-subtle bg-surface/40 py-16 sm:py-20"
      data-testid="landing-roadmap-section"
    >
      <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl space-y-3">
          <p className="font-mono text-small font-semibold uppercase tracking-widest text-primary-text">
            Perspectives d&apos;évolution
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
            Une trajectoire claire, bâtie sur un socle déjà opérationnel
          </h2>
          <p className="text-body leading-relaxed text-secondary sm:text-base">
            IRYX s&apos;appuie aujourd&apos;hui sur un socle V1 opérationnel et déploie
            progressivement ses offres Cloud, Private, Services ainsi que de nouveaux moteurs
            forensiques.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {ROADMAP_HORIZONS.map((horizon) => (
            <Card key={horizon.phase} className="bg-surface">
              <CardContent className="flex h-full flex-col gap-4 p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-small font-semibold uppercase tracking-wider text-secondary">
                    {horizon.phase}
                  </span>
                  <Badge variant={horizon.statusVariant}>{horizon.statusLabel}</Badge>
                </div>

                <h3 className="font-display text-h2 text-primary">{horizon.title}</h3>

                <ul className="space-y-2.5 border-t border-subtle pt-4">
                  {horizon.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-body text-secondary">
                      {horizon.statusVariant === 'success' ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-success"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      ) : (
                        <Clock
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      )}
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
