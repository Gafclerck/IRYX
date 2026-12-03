import { Trash2 } from 'lucide-react'
import { AgentBadge } from '../../../components/common/AgentBadge'
import { Button } from '../../../components/ui/Button'
import type { InvestigationPlanStep } from '../types'

export interface PlanStepListProps {
  readonly steps: readonly InvestigationPlanStep[]
  readonly readOnly?: boolean
  readonly onRemove?: (stepId: number) => void
  readonly removeDisabled?: boolean
}

/**
 * Liste numérotée des étapes forensiques proposées par le Planner IA (Story 13.2 / F4.1–F4.2).
 * Chaque proposition est visuellement marquée Agent IA (`--irix-color-agent`).
 */
export function PlanStepList({
  steps,
  readOnly = false,
  onRemove,
  removeDisabled = false,
}: PlanStepListProps) {
  return (
    <section aria-labelledby="plan-steps-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 id="plan-steps-heading" className="font-display text-h3 text-primary">
            Séquence proposée par le Planner
          </h2>
          <AgentBadge label="Proposition Planner IA" data-testid="plan-planner-agent-badge" />
        </div>
        <span className="text-small font-semibold uppercase tracking-wider text-secondary">
          {readOnly ? 'Lecture seule' : 'Pour consultation'}
        </span>
      </div>

      <ol className="space-y-3" data-testid="plan-step-list">
        {steps.map((step, index) => (
          <li
            key={`${step.step_id}-${index}`}
            className="rounded-lg border border-subtle bg-surface p-4"
            data-testid={`plan-step-${step.step_id}`}
          >
            <div className="flex items-start gap-3">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-agent/60 bg-canvas font-mono text-body-strong text-agent"
                aria-label={`Étape ${step.step_id}`}
                data-testid={`plan-step-number-${step.step_id}`}
              >
                {step.step_id}
              </span>

              <dl className="grid flex-1 grid-cols-1 gap-x-6 gap-y-2 text-body md:grid-cols-2">
                <div className="md:col-span-2">
                  <dt className="text-small font-semibold uppercase tracking-wider text-secondary">
                    Objectif d’analyse
                  </dt>
                  <dd
                    className="mt-0.5 text-primary"
                    data-testid={`plan-step-objective-${step.step_id}`}
                  >
                    {step.rationale || 'Objectif analytique défini par le Planner'}
                  </dd>
                </div>

                <div>
                  <dt className="text-small font-semibold uppercase tracking-wider text-secondary">
                    Agent responsable
                  </dt>
                  <dd className="mt-1" data-testid={`plan-step-agent-${step.step_id}`}>
                    <AgentBadge label="Agent d’exécution IA" />
                  </dd>
                </div>

                <div>
                  <dt className="text-small font-semibold uppercase tracking-wider text-secondary">
                    Outil forensique requis
                  </dt>
                  <dd
                    className="mt-0.5 font-mono text-mono text-primary"
                    data-testid={`plan-step-tool-${step.step_id}`}
                  >
                    {step.tool_name}
                  </dd>
                </div>

                <div className="md:col-span-2">
                  <dt className="text-small font-semibold uppercase tracking-wider text-secondary">
                    Preuves visées
                  </dt>
                  <dd
                    className="mt-0.5 break-all font-mono text-mono text-secondary"
                    data-testid={`plan-step-evidence-${step.step_id}`}
                  >
                    {step.target_evidence_id}
                  </dd>
                </div>
              </dl>

              {onRemove && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onRemove(step.step_id)}
                  disabled={removeDisabled}
                  aria-label={`Retirer l’étape ${step.step_id}`}
                  data-testid={`plan-remove-step-${step.step_id}`}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Retirer</span>
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>

      {steps.length === 0 && (
        <p className="text-body text-secondary" data-testid="plan-step-list-empty">
          Aucune étape d’analyse disponible.
        </p>
      )}
    </section>
  )
}
