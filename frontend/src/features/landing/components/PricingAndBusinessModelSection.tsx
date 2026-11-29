import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Briefcase, Check, Clock, Layers } from 'lucide-react'
import { Badge, Button, Card, CardContent } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import { BUSINESS_MODEL_SUMMARIES, COMPLEMENTARY_OFFERS, PRICING_TIERS } from '../data/landingData'

export interface PricingAndBusinessModelSectionProps {
  readonly isAuthenticated: boolean
  readonly onOpenDemoModal: () => void
}

const SUMMARY_ICONS = [Layers, Briefcase] as const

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
      <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-small font-semibold uppercase tracking-widest text-primary-text">
              Plans &amp; Modèle Économique
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
              Des formules progressives, du pilote Cloud au déploiement souverain
            </h2>
            <p className="text-body leading-relaxed text-secondary sm:text-base">
              IRYX associe une stratégie Open Core (Cloud managé ou déploiement privé) et des
              services d&apos;expertise. Démarrez dès maintenant sur l&apos;environnement
              d&apos;évaluation.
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
          {BUSINESS_MODEL_SUMMARIES.map((item, index) => {
            const Icon = SUMMARY_ICONS[index] ?? Layers
            return (
              <Card key={item.id} className="bg-surface">
                <CardContent className="flex items-start gap-4 p-5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-subtle bg-canvas">
                    <Icon
                      className="h-4 w-4 text-primary-text"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-h3 text-primary">{item.title}</h3>
                    <p className="text-body text-secondary">{item.description}</p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {PRICING_TIERS.map((tier) => {
            const priceLabel = billingCycle === 'annual' ? tier.annualLabel : tier.monthlyLabel
            return (
              <Card
                key={tier.id}
                data-testid={`pricing-tier-${tier.id}`}
                className={cn(
                  'flex flex-col justify-between bg-surface',
                  tier.highlighted ? 'border-primary-text' : 'border-subtle',
                )}
              >
                <CardContent className="flex h-full flex-col justify-between gap-6 p-6">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-h2 text-primary">{tier.name}</h3>
                      <Badge variant={tier.availabilityVariant}>{tier.availabilityLabel}</Badge>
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
                          {tier.isAvailable ? (
                            <Check
                              className="mt-0.5 h-4 w-4 shrink-0 text-success"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          ) : (
                            <Clock
                              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          )}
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

        <div className="rounded-lg border border-subtle bg-surface p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-subtle pb-3">
            <h3 className="font-display text-h3 text-primary">
              Options complémentaires &amp; Services
            </h3>
            <span className="font-mono text-small text-secondary">
              Ouverture progressive après la phase pilote
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {COMPLEMENTARY_OFFERS.map((offer) => (
              <div
                key={offer.id}
                data-testid={`complementary-offer-${offer.id}`}
                className="space-y-2 rounded-md border border-subtle bg-canvas p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-body-strong text-primary">{offer.name}</span>
                  <Badge variant="warning">{offer.availabilityLabel}</Badge>
                </div>
                <p className="text-small leading-relaxed text-secondary">{offer.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
