import { useNavigate } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import type { CaseItem } from '../../../api/cases-types'
import { UtcTimestamp } from '../../../components/common'
import { Button } from '../../../components/ui'
import { CasesStatusBadge } from './CasesStatusBadge'

export interface CasesTableProps {
  readonly items: CaseItem[]
}

export function CasesTable({ items }: CasesTableProps) {
  const navigate = useNavigate()

  const handleRowClick = (caseId: string) => {
    navigate(`/cases/${caseId}`)
  }

  const handleKeyDown = (e: React.KeyboardEvent, caseId: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      navigate(`/cases/${caseId}`)
    }
  }

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-subtle bg-surface">
      <table className="w-full border-collapse text-left text-body text-primary" role="table">
        <thead className="border-b border-subtle bg-canvas text-small font-semibold uppercase tracking-wider text-secondary">
          <tr>
            <th scope="col" className="px-4 py-3">
              Titre du dossier
            </th>
            <th scope="col" className="px-4 py-3">
              Statut
            </th>
            <th scope="col" className="px-4 py-3">
              Date de détection UTC
            </th>
            <th scope="col" className="px-4 py-3 text-right">
              Preuves scellées
            </th>
            <th scope="col" className="px-4 py-3 text-right">
              Action
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-subtle bg-surface" data-testid="cases-table-body">
          {items.map((c) => (
            <tr
              key={c.id}
              onClick={() => handleRowClick(c.id)}
              onKeyDown={(e) => handleKeyDown(e, c.id)}
              tabIndex={0}
              role="row"
              aria-label={`Dossier ${c.title}`}
              className="cursor-pointer transition-colors duration-fast hover:bg-raised focus-visible:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-text"
              data-testid={`case-row-${c.id}`}
            >
              <td className="px-4 py-3 font-semibold text-primary">
                <div className="flex flex-col gap-0.5">
                  <span>{c.title}</span>
                  {c.description && (
                    <span className="line-clamp-1 text-small font-normal text-secondary">
                      {c.description}
                    </span>
                  )}
                </div>
              </td>
              <td className="whitespace-nowrap px-4 py-3">
                <CasesStatusBadge status={c.status} uppercase />
              </td>
              <td className="whitespace-nowrap px-4 py-3">
                <UtcTimestamp value={c.created_at} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-mono text-primary">
                <span data-testid={`case-evidence-count-${c.id}`}>{c.evidence_count}</span>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    navigate(`/cases/${c.id}`)
                  }}
                  aria-label={`Ouvrir ${c.title}`}
                  data-testid={`open-case-${c.id}`}
                >
                  <span>Ouvrir</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
