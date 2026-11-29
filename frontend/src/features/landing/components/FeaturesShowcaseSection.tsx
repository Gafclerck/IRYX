import { Check, Terminal } from 'lucide-react'
import { IRIX_SCREENSHOTS } from '../../../assets/screenshots'
import {
  Badge,
  Card,
  CardContent,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../../components/ui'
import { FEATURE_SHOWCASE_TABS, FORENSIC_TOOLS } from '../data/landingData'
import { ScreenshotFrame } from './ScreenshotFrame'

export function FeaturesShowcaseSection() {
  return (
    <section
      id="fonctionnalites"
      className="border-b border-subtle bg-surface/40 py-16 sm:py-20"
      data-testid="landing-features-section"
    >
      <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl space-y-3">
          <p className="font-mono text-small font-semibold uppercase tracking-widest text-primary-text">
            Fonctionnalités de la plateforme
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
            Un poste d&apos;investigation complet, de l&apos;acquisition au rapport scellé
          </h2>
          <p className="text-body leading-relaxed text-secondary sm:text-base">
            Explorez les écrans clés d&apos;IRYX et les analyseurs forensiques intégrés au sein de
            la Gateway sécurisée.
          </p>
        </div>

        <Tabs defaultValue={FEATURE_SHOWCASE_TABS[0]?.id ?? 'cases'} className="w-full">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1.5 bg-surface p-1.5">
            {FEATURE_SHOWCASE_TABS.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className="text-small sm:text-body">
                {tab.tabLabel}
              </TabsTrigger>
            ))}
          </TabsList>

          {FEATURE_SHOWCASE_TABS.map((tab) => (
            <TabsContent key={tab.id} value={tab.id} className="mt-6">
              <div className="grid items-center gap-8 rounded-lg border border-subtle bg-surface p-5 sm:p-8 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-5">
                  <Badge variant={tab.badgeVariant}>{tab.badgeLabel}</Badge>
                  <h3 className="font-display text-h1 text-primary">{tab.title}</h3>
                  <p className="text-body leading-relaxed text-secondary">{tab.summary}</p>
                  <ul className="space-y-3 border-t border-subtle pt-4">
                    {tab.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5 text-body text-primary">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-7">
                  <ScreenshotFrame asset={IRIX_SCREENSHOTS[tab.screenshotKey]} showCaption />
                </div>
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-body-strong text-primary">
              <Terminal
                className="h-4 w-4 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>Registre des outils forensiques en liste blanche (Forensic Gateway)</span>
            </div>
            <span className="font-mono text-small text-secondary">
              6 parseurs natifs · 0 shell exposé
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FORENSIC_TOOLS.map((tool) => (
              <Card key={tool.name} className="bg-surface">
                <CardContent className="flex h-full flex-col justify-between gap-3 p-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <code className="rounded-sm border border-subtle bg-canvas px-2 py-0.5 font-mono text-small font-semibold text-primary-text">
                        {tool.name}
                      </code>
                      <span className="font-mono text-small text-secondary">
                        Timeout {tool.timeout}
                      </span>
                    </div>
                    <p className="text-body leading-relaxed text-secondary">{tool.scope}</p>
                  </div>
                  <p className="border-t border-subtle pt-2.5 font-mono text-small text-secondary">
                    Moteur : {tool.library}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
