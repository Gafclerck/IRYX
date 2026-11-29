import { CheckCircle2, Cpu, Eye, GitBranch, SlidersHorizontal, XCircle } from 'lucide-react'
import { Badge, Card, CardContent } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import { AGENTIC_PIPELINE_STEPS, AI_BOUNDARIES } from '../data/landingData'

export function AgenticWorkflowSection() {
  return (
    <section
      id="fonctionnement"
      className="border-b border-subtle bg-canvas py-16 sm:py-20"
      data-testid="landing-agentic-section"
    >
      <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-small font-semibold uppercase tracking-widest text-agent">
              Architecture IA Agentique &amp; Contrôle
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-display">
              Des rôles spécialisés et étanches, sous trois portes humaines obligatoires
            </h2>
            <p className="text-body leading-relaxed text-secondary sm:text-base">
              IRYX sépare strictement le raisonnement probabiliste des agents de l&apos;exécution
              technique et de la vérification. Aucune conclusion ne peut exister sans observation
              vérifiée en base.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="agent">
              <Cpu className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Agent IA</span>
            </Badge>
            <Badge variant="warning">
              <Eye className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Porte Humaine</span>
            </Badge>
            <Badge variant="primary">
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Moteur Déterministe</span>
            </Badge>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {AGENTIC_PIPELINE_STEPS.map((step) => {
            const borderTone =
              step.kind === 'agent'
                ? 'border-agent/50'
                : step.kind === 'gate'
                  ? 'border-warning/50'
                  : 'border-subtle'

            const badgeVariant =
              step.kind === 'agent' ? 'agent' : step.kind === 'gate' ? 'warning' : 'primary'

            return (
              <Card key={step.stepNumber} className={cn('bg-surface', borderTone)}>
                <CardContent className="flex h-full flex-col gap-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-small font-semibold text-secondary">
                      PHASE {step.stepNumber}
                    </span>
                    <Badge variant={badgeVariant}>{step.kindLabel}</Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <GitBranch
                      className={cn(
                        'h-4 w-4 shrink-0',
                        step.kind === 'agent'
                          ? 'text-agent'
                          : step.kind === 'gate'
                            ? 'text-warning'
                            : 'text-primary-text',
                      )}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-h3 text-primary">{step.title}</h3>
                  </div>

                  <p className="text-body leading-relaxed text-secondary">{step.description}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="border-agent/40 bg-surface">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center justify-between gap-2 border-b border-subtle pb-3">
                <h3 className="font-display text-h3 text-primary">
                  Ce que nos agents IA réalisent
                </h3>
                <Badge variant="agent">Inférence encadrée</Badge>
              </div>
              <ul className="space-y-2.5">
                {AI_BOUNDARIES.does.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-body text-secondary">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-agent"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="border-subtle bg-surface">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center justify-between gap-2 border-b border-subtle pb-3">
                <h3 className="font-display text-h3 text-primary">
                  Ce qu&apos;aucun agent ne fait jamais
                </h3>
                <Badge variant="success">Garde-fou strict</Badge>
              </div>
              <ul className="space-y-2.5">
                {AI_BOUNDARIES.neverDoes.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-body text-secondary">
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-critical"
                      strokeWidth={1.5}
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
    </section>
  )
}
