import { ForbiddenState } from '../../../components/feedback'

export function CasesForbiddenBanner() {
  return (
    <ForbiddenState
      title="Accès refusé"
      message="Vous n'avez pas accès aux dossiers de cette organisation. Veuillez contacter votre administrateur."
      data-testid="cases-forbidden-banner"
    />
  )
}
