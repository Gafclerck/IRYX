import { IRIX_SCREENSHOTS } from '../../../assets/screenshots'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui'
import { PRODUCT_SHOWCASE_TABS } from '../data/landingData'
import { ScreenshotFrame } from './ScreenshotFrame'

export function FeaturesShowcaseSection() {
  return (
    <section
      id="apercu"
      className="border-b border-subtle bg-canvas py-20 sm:py-24"
      data-testid="landing-features-section"
    >
      <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
            L&apos;application en un coup d&apos;œil
          </h2>
          <p className="text-body text-secondary sm:text-base">
            Parcourez les écrans principaux du poste d&apos;investigation.
          </p>
        </div>

        <Tabs defaultValue={PRODUCT_SHOWCASE_TABS[0]?.id ?? 'cases'} className="w-full">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1.5 bg-surface p-1.5">
            {PRODUCT_SHOWCASE_TABS.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className="text-small sm:text-body">
                {tab.tabLabel}
              </TabsTrigger>
            ))}
          </TabsList>

          {PRODUCT_SHOWCASE_TABS.map((tab) => (
            <TabsContent key={tab.id} value={tab.id} className="mt-6">
              <div className="grid items-center gap-8 rounded-lg border border-subtle bg-surface p-6 sm:p-8 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-4">
                  <h3 className="font-display text-h1 text-primary">{tab.title}</h3>
                  <p className="text-body leading-relaxed text-secondary">{tab.summary}</p>
                </div>

                <div className="lg:col-span-8">
                  <ScreenshotFrame
                    asset={IRIX_SCREENSHOTS[tab.screenshotKey]}
                    showCaption={false}
                  />
                </div>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  )
}
