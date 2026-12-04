import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Code2, Cpu, Database, Lock, ShieldCheck } from 'lucide-react'
import { hasAuthSession } from '../api/auth-memory'
import { Badge, Button, Card, CardContent } from '../components/ui'
import { LandingFooterAndCta, LandingNavbar } from '../features/landing'
import { Reveal } from '../features/landing/components/Reveal'
import {
  COMMERCIAL_PILLARS,
  COMPANY_ACTIVITIES,
  DEPLOYMENT_COMPARISON,
  OPEN_CORE_COMPONENTS,
  PROFESSIONAL_SERVICES,
  RESOURCE_DIMENSIONS,
} from '../features/landing/data/companyData'
import { cn } from '../lib/cn'

const DIMENSION_ICONS = [Database, Cpu, ShieldCheck] as const

export function CompanyPage() {
  const isAuthenticated = hasAuthSession()
  const [selectedPillarId, setSelectedPillarId] = useState('cloud')
  const [selectedComponentId, setSelectedComponentId] = useState('core')
  const [selectedServiceId, setSelectedServiceId] = useState('deploy')

  const activePillar =
    COMMERCIAL_PILLARS.find((item) => item.id === selectedPillarId) ?? COMMERCIAL_PILLARS[0]
  const activeComponent =
    OPEN_CORE_COMPONENTS.find((item) => item.id === selectedComponentId) ?? OPEN_CORE_COMPONENTS[0]
  const activeService =
    PROFESSIONAL_SERVICES.find((item) => item.id === selectedServiceId) ?? PROFESSIONAL_SERVICES[0]

  if (!activePillar || !activeComponent || !activeService) {
    return null
  }

  return (
    <div className="min-h-screen bg-canvas text-primary" data-testid="company-page">
      <LandingNavbar isAuthenticated={isAuthenticated} />

      <main>
        <section className="border-b border-subtle bg-canvas py-20 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="space-y-5 lg:col-span-6">
                <Badge variant="primary">IRYX Optima</Badge>
                <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-primary sm:text-4xl">
                  L&apos;investigation numérique souveraine pour l&apos;écosystème cybersécurité
                  africain.
                </h1>
                <p className="text-base leading-relaxed text-secondary sm:text-lg">
                  IRYX combine outils forensiques, agents IA supervisés et expertise opérationnelle
                  pour transformer les preuves numériques en renseignement actionnable.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button asChild variant="primary" size="lg">
                    <a href="/#abonnements">
                      <span>Voir les abonnements Cloud</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link to={isAuthenticated ? '/cases' : '/register'}>
                      <span>{isAuthenticated ? 'Mon espace' : 'Créer un compte'}</span>
                    </Link>
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-6" data-testid="company-pillar-switcher">
                <Card className="bg-surface">
                  <div
                    role="tablist"
                    aria-label="Offres commerciales IRYX"
                    className="grid grid-cols-2 border-b border-subtle sm:grid-cols-4"
                  >
                    {COMMERCIAL_PILLARS.map((pillar) => {
                      const isActive = pillar.id === activePillar.id
                      return (
                        <button
                          key={pillar.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setSelectedPillarId(pillar.id)}
                          className={cn(
                            'border-b-2 px-3 py-3 text-left text-small font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
                            isActive
                              ? 'border-primary-text bg-raised/50 text-primary'
                              : 'border-transparent text-secondary hover:bg-raised/30 hover:text-primary',
                          )}
                        >
                          {pillar.label}
                        </button>
                      )
                    })}
                  </div>

                  <CardContent className="space-y-4 p-6">
                    <div className="space-y-1">
                      <h2 className="font-display text-h2 text-primary">{activePillar.title}</h2>
                      <p className="text-body text-secondary">{activePillar.summary}</p>
                    </div>

                    <div className="grid gap-3 border-y border-subtle py-3 sm:grid-cols-2">
                      <div>
                        <div className="font-mono text-small text-secondary">Cible</div>
                        <div className="text-body font-medium text-primary">
                          {activePillar.target}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-small text-secondary">Modèle</div>
                        <div className="text-body font-medium text-primary">
                          {activePillar.billing}
                        </div>
                      </div>
                    </div>

                    <ul className="space-y-2">
                      {activePillar.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2.5 text-body text-secondary">
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {COMPANY_ACTIVITIES.map((activity, index) => (
                <Reveal key={activity.index} delayMs={index * 60}>
                  <Card className="h-full bg-surface transition-colors duration-base hover:border-primary-text/50">
                    <CardContent className="space-y-3 p-6">
                      <span className="inline-block font-mono text-small font-semibold text-primary-text">
                        {activity.index}
                      </span>
                      <h2 className="font-display text-h2 text-primary">{activity.title}</h2>
                      <p className="text-body leading-relaxed text-secondary">
                        {activity.description}
                      </p>
                    </CardContent>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="open-core" className="border-b border-subtle bg-surface/50 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
                Architecture Open Core
              </h2>
              <p className="text-body text-secondary sm:text-base">
                Sélectionnez un composant pour explorer son périmètre technique et sa licence.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div
                role="tablist"
                aria-label="Composants Open Core"
                className="flex flex-col gap-3 lg:col-span-5"
              >
                {OPEN_CORE_COMPONENTS.map((component) => {
                  const isActive = component.id === activeComponent.id
                  return (
                    <button
                      key={component.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedComponentId(component.id)}
                      className={cn(
                        'flex items-center justify-between gap-4 border p-4 text-left transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
                        isActive
                          ? 'border-primary-text bg-surface'
                          : 'border-subtle bg-surface/70 hover:border-control hover:bg-surface',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <Code2
                          className="h-4 w-4 shrink-0 text-primary-text"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span className="font-mono text-body font-semibold text-primary">
                          {component.name}
                        </span>
                      </div>
                      <Badge variant={component.license.includes('Apache') ? 'primary' : 'default'}>
                        {component.license}
                      </Badge>
                    </button>
                  )
                })}
              </div>

              <div className="lg:col-span-7">
                <Card className="h-full bg-surface" data-testid="company-open-core-detail">
                  <CardContent className="space-y-5 p-6 sm:p-8">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-4">
                      <h3 className="font-mono text-h2 font-bold text-primary">
                        {activeComponent.name}
                      </h3>
                      <Badge
                        variant={
                          activeComponent.license.includes('Apache') ? 'primary' : 'default'
                        }
                      >
                        {activeComponent.license}
                      </Badge>
                    </div>

                    <p className="text-base leading-relaxed text-secondary">
                      {activeComponent.purpose}
                    </p>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {activeComponent.scope.map((item) => (
                        <div
                          key={item}
                          className="flex items-start gap-2.5 border border-subtle bg-canvas p-3 text-body text-primary"
                        >
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        <section id="private" className="border-b border-subtle bg-canvas py-20 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
                Comparer nos modes de déploiement
              </h2>
              <p className="text-body text-secondary sm:text-base">
                Choisissez entre IRYX Cloud, IRYX Private On-Premise ou l&apos;accès API et
                Pay-Per-Investigation.
              </p>
            </div>

            <div className="overflow-x-auto border border-subtle bg-surface">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-subtle bg-raised/40">
                    <th className="p-4 font-display text-small font-semibold uppercase tracking-wider text-secondary">
                      Critère
                    </th>
                    <th className="p-4 font-display text-h3 text-primary">IRYX Cloud</th>
                    <th className="p-4 font-display text-h3 text-primary-text">IRYX Private</th>
                    <th className="p-4 font-display text-h3 text-primary">
                      API &amp; Pay-Per-Investigation
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {DEPLOYMENT_COMPARISON.map((row) => (
                    <tr key={row.criterion} className="border-b border-subtle last:border-b-0">
                      <td className="p-4 font-mono text-small font-semibold text-primary">
                        {row.criterion}
                      </td>
                      <td className="p-4 text-body text-secondary">{row.cloud}</td>
                      <td className="p-4 text-body text-primary">{row.privateOffer}</td>
                      <td className="p-4 text-body text-secondary">{row.payPerUse}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="services" className="border-b border-subtle bg-surface/50 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
                IRYX Professional Services
              </h2>
              <p className="text-body text-secondary sm:text-base">
                Des prestations d&apos;expertise facturées au forfait, au tarif journalier ou sur
                devis projet, indépendamment des abonnements logiciels.
              </p>
            </div>

            <div className="space-y-6">
              <div
                role="tablist"
                aria-label="Services professionnels IRYX"
                className="flex flex-wrap gap-2"
              >
                {PROFESSIONAL_SERVICES.map((service) => {
                  const isActive = service.id === activeService.id
                  return (
                    <button
                      key={service.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedServiceId(service.id)}
                      className={cn(
                        'border px-4 py-2 text-body font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text',
                        isActive
                          ? 'border-primary-text bg-primary-fill text-on-primary'
                          : 'border-subtle bg-surface text-primary hover:border-control hover:bg-raised',
                      )}
                    >
                      {service.title}
                    </button>
                  )
                })}
              </div>

              <Card className="bg-surface" data-testid="company-service-detail">
                <CardContent className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-3 lg:col-span-6">
                    <div className="font-mono text-small font-semibold text-primary-text">
                      {activeService.billing}
                    </div>
                    <h3 className="font-display text-h1 text-primary">{activeService.title}</h3>
                    <p className="text-base leading-relaxed text-secondary">
                      {activeService.description}
                    </p>
                  </div>

                  <div className="space-y-2.5 border-t border-subtle pt-4 lg:col-span-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                    {activeService.deliverables.map((deliverable) => (
                      <div
                        key={deliverable}
                        className="flex items-start gap-2.5 text-body text-primary"
                      >
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{deliverable}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="border-b border-subtle bg-canvas py-20 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="space-y-4 lg:col-span-5">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-5 w-5 text-primary-text" strokeWidth={1.5} aria-hidden="true" />
                  <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
                    Confidentialité IA &amp; ressources
                  </h2>
                </div>
                <p className="text-body leading-relaxed text-secondary">
                  La génération de rapports s&apos;appuie sur l&apos;API RodiumAi avec Claude Sonnet
                  pour les rapports forensiques détaillés et Claude Haiku pour les synthèses
                  exécutives. Les preuves originales restent dans l&apos;environnement contrôlé :
                  seuls des résumés validés et minimisés sont transmis après autorisation de
                  l&apos;analyste.
                </p>
              </div>

              <div className="grid gap-6 sm:grid-cols-3 lg:col-span-7">
                {RESOURCE_DIMENSIONS.map((dimension, index) => {
                  const Icon = DIMENSION_ICONS[index] ?? Database
                  return (
                    <Card
                      key={dimension.title}
                      className="bg-surface transition-colors duration-base hover:border-primary-text/50"
                    >
                      <CardContent className="space-y-3 p-5">
                        <Icon
                          className="h-5 w-5 text-primary-text"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <h3 className="font-display text-h3 text-primary">{dimension.title}</h3>
                        <p className="text-body leading-relaxed text-secondary">
                          {dimension.description}
                        </p>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      <LandingFooterAndCta isAuthenticated={isAuthenticated} />
    </div>
  )
}
