import { Users } from 'lucide-react'
import type { CaseMember } from '../../../api/cases-types'
import { Badge, Card, CardContent, CardHeader, CardTitle } from '../../../components/ui'

export interface CaseMembersListProps {
  readonly members?: readonly CaseMember[]
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrateur',
  analyst: 'Analyste',
  investigator: 'Enquêteur',
  viewer: 'Observateur',
}

export function CaseMembersList({ members = [] }: CaseMembersListProps) {
  return (
    <Card aria-labelledby="case-members-heading" data-testid="case-members-section">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary-text" strokeWidth={1.5} aria-hidden="true" />
          <CardTitle id="case-members-heading" className="text-h3">
            Membres autorisés
          </CardTitle>
        </div>
        <Badge variant="outline">Lecture seule</Badge>
      </CardHeader>

      <CardContent>
        {members.length === 0 ? (
          <p className="text-body text-secondary" data-testid="empty-members-msg">
            Aucun membre rattaché à ce dossier.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-body text-primary" role="table">
              <thead>
                <tr className="border-b border-subtle text-small font-semibold uppercase tracking-wider text-secondary">
                  <th scope="col" className="py-2 pr-4">
                    Identité / Adresse électronique
                  </th>
                  <th scope="col" className="py-2 px-4">
                    Rôle attribué
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle" data-testid="case-members-table-body">
                {members.map((member) => (
                  <tr key={member.id} className="transition-colors duration-fast hover:bg-raised">
                    <td className="py-2.5 pr-4 font-semibold text-primary">
                      <div className="flex flex-col">
                        <span>{member.name || member.email}</span>
                        {member.name && (
                          <span className="font-mono text-small font-normal text-secondary">
                            {member.email}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <Badge variant="default">
                        {ROLE_LABELS[member.role] || member.role}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
