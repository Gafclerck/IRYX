import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, HardDrive, Layers } from 'lucide-react'
import { Badge, Button, Card, CardContent } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import { PRICING_TIERS } from '../data/landingData'

export interface PricingAndBusinessModelSectionProps {
  readonly isAuthenticated: boolean
  readonly onOpenDemoModal: () => void
}

export function PricingAndBusinessModelSection({
  isAuthenticated,
  onOpenDemoModal,
}: PricingAndBusinessModelSectionProps) {
  const [billingCycle, setBillingCycle] = useState<'annual' | 'monthly'>('annual')

  return (
    <section
      id="offres"
      className="border-b border-subtle bg-canvas py-16 sm:py-20"
      data-testid="landing-pricing-section"
    >
      <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-small font-semibold uppercase tracking-widest text-primary-text">
              Plans &amp; Modèles Économiques
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
              Des formules adaptées à votre maturité et à vos impératifs de souveraineté
            </h2>
            <p className="text-body leading-relaxed text-secondary sm:text-base">
              Choisissez entre un démarrage immédiat dans le cloud ou un déploiement souverain sur
              votre infrastructure interne, avec maîtrise complète des appels LLM.
            </p>
          </div>

          <div
            role="group"
            aria-label="Choix du cycle de facturation"
            className="inline-flex shrink-0 items-center rounded-md border border-subtle bg-surface p-1"
          >
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              aria-pressed={billingCycle === 'monthly'}
              className={cn(
                'rounded-sm px-3.5 py-1.5 text-small font-semibold transition-colors duration-fast',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
                billingCycle === 'monthly'
                  ? 'bg-raised text-primary'
                  : 'text-secondary hover:text-primary',
              )}
            >
              Mensuel
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              aria-pressed={billingCycle === 'annual'}
              className={cn(
                'rounded-sm px-3.5 py-1.5 text-small font-semibold transition-colors duration-fast',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
                billingCycle === 'annual'
                  ? 'bg-primary-fill text-on-primary'
                  : 'text-secondary hover:text-primary',
              )}
            >
              Annuel
            </button>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Card className="bg-surface">
            <CardContent className="flex items-start gap-4 p-5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-subtle bg-canvas">
                <Layers
                  className="h-4 w-4 text-primary-text"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-h3 text-primary">Modèle SaaS Cloud Managé</h3>
                <p className="text-body text-secondary">
                  Abonnement par organisation et nombre de sièges. Idéal pour démarrer en quelques
                  minutes sans gestion d&apos;infrastructure.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-surface">
            <CardContent className="flex items-start gap-4 p-5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-subtle bg-canvas">
                <HardDrive
                  className="h-4 w-4 text-primary-text"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-h3 text-primary">
                  Modèle Licence On-Premise &amp; BYOK
                </h3>
                <p className="text-body text-secondary">
                  Licence annuelle Docker Compose en réseau isolé avec option BYOK pour connecter
                  directement votre propre modèle LLM privé ou local.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {PRICING_TIERS.map((tier) => {
            const priceLabel = billingCycle === 'annual' ? tier.annualLabel : tier.monthlyLabel
            return (
              <Card
                key={tier.id}
                className={cn(
                  'flex flex-col justify-between bg-surface',
                  tier.highlighted ? 'border-primary-text' : 'border-subtle',
                )}
              >
                <CardContent className="flex h-full flex-col justify-between gap-6 p-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-h2 text-primary">{tier.name}</h3>
                      {tier.highlighted && <Badge variant="primary">Recommandé</Badge>}
                    </div>

                    <p className="text-body text-secondary">{tier.audience}</p>

                    <div className="space-y-1 border-y border-subtle py-4">
                      <p className="font-display text-h1 text-primary">{priceLabel}</p>
                      <p className="font-mono text-small text-primary-text">{tier.deployment}</p>
                      <p className="text-small text-secondary">{tier.priceNote}</p>
                    </div>

                    <ul className="space-y-2.5">
                      {tier.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-body text-primary"
                        >
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-success"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {tier.ctaAction === 'register' ? (
                    <Button
                      asChild
                      variant={tier.highlighted ? 'primary' : 'outline'}
                      size="lg"
                      className="w-full"
                    >
                      <Link to={isAuthenticated ? '/cases' : '/register'}>
                        <span>{tier.ctaLabel}</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full"
                      onClick={onOpenDemoModal}
                    >
                      <span>{tier.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </Button>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </section>
  )
}
