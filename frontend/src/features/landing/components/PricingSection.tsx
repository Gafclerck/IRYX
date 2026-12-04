import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardFooter, CardHeader } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import { SUBSCRIPTION_PLANS } from '../data/landingData'
import { Reveal } from './Reveal'

export interface PricingSectionProps {
  readonly isAuthenticated: boolean
}

type BillingCycle = 'monthly' | 'annual'

export function PricingSection({ isAuthenticated }: PricingSectionProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly')

  return (
    <section
      id="abonnements"
      className="border-b border-subtle bg-canvas py-20 sm:py-24"
      data-testid="landing-pricing-section"
    >
      <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
              Abonnements IRYX Cloud
            </h2>
            <p className="text-body text-secondary sm:text-base">
              Une tarification en FCFA adaptée aux organisations africaines, en facturation
              mensuelle ou annuelle.
            </p>
          </div>

          <div
            role="group"
            aria-label="Cycle de facturation"
            className="inline-flex self-start border border-subtle bg-surface p-1"
          >
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              aria-pressed={billingCycle === 'monthly'}
              className={cn(
                'px-3.5 py-1.5 text-body font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
                billingCycle === 'monthly'
                  ? 'bg-primary-fill text-on-primary'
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
                'px-3.5 py-1.5 text-body font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
                billingCycle === 'annual'
                  ? 'bg-primary-fill text-on-primary'
                  : 'text-secondary hover:text-primary',
              )}
            >
              Annuel
            </button>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {SUBSCRIPTION_PLANS.map((plan, index) => {
            const price = billingCycle === 'monthly' ? plan.monthlyPrice : plan.annualPrice
            const periodLabel = plan.isCustom
              ? 'Tarification contractuelle'
              : billingCycle === 'monthly'
                ? 'par mois'
                : 'par an, paiement anticipé'

            return (
              <Reveal key={plan.id} delayMs={index * 60}>
                <Card
                  className={cn(
                    'flex h-full flex-col bg-surface transition-colors duration-base hover:border-primary-text/60',
                    plan.featured && 'border-primary-text',
                  )}
                  data-testid={`pricing-plan-${plan.id}`}
                >
                <CardHeader className="space-y-2 border-b border-subtle p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-h2 text-primary">{plan.name}</h3>
                    {plan.featured && <Badge variant="primary">Recommandé</Badge>}
                  </div>
                  <p className="text-small text-secondary">{plan.target}</p>
                </CardHeader>

                <CardContent className="flex-1 space-y-5 p-6">
                  <div className="space-y-1">
                    <div className="font-display text-2xl font-bold tracking-tight text-primary">
                      {price}
                    </div>
                    <div className="text-small text-secondary">{periodLabel}</div>
                  </div>

                  <div className="border-y border-subtle py-2.5 font-mono text-small font-semibold text-primary-text">
                    {plan.reportQuota}
                  </div>

                  <ul className="space-y-2.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-body text-secondary">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>

                <CardFooter className="border-t border-subtle p-6">
                  {plan.isCustom ? (
                    <Button asChild variant="outline" size="md" className="w-full">
                      <Link to="/company#private">
                        <span>Voir IRYX Private</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      asChild
                      variant={plan.featured ? 'primary' : 'outline'}
                      size="md"
                      className="w-full"
                    >
                      <Link to={isAuthenticated ? '/cases' : '/register'}>
                        <span>{isAuthenticated ? 'Mon espace' : 'Choisir ce plan'}</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                    </Button>
                  )}
                </CardFooter>
                </Card>
              </Reveal>
            )
          })}
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border border-subtle bg-surface p-5 sm:flex-row sm:items-center">
          <p className="text-body text-secondary">
            Déploiement On-Premise, services forensiques, formation SOC/CSIRT ou accès API à la
            demande.
          </p>
          <Button asChild variant="ghost" size="md" className="shrink-0">
            <Link to="/company">
              <span>Découvrir IRYX Company</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
