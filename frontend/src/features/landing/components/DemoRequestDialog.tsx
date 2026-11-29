import { useState, type FormEvent } from 'react'
import { CheckCircle2 } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Textarea,
} from '../../../components/ui'

export interface DemoRequestDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

export function DemoRequestDialog({ open, onOpenChange }: DemoRequestDialogProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [organization, setOrganization] = useState('')
  const [context, setContext] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const handleClose = (nextOpen: boolean) => {
    onOpenChange(nextOpen)
    if (!nextOpen) {
      setErrorMessage(null)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!fullName.trim() || !email.trim() || !organization.trim()) {
      setErrorMessage(
        'Veuillez renseigner votre nom, votre email professionnel et votre organisation.',
      )
      return
    }
    setErrorMessage(null)
    setSubmitted(true)
  }

  const handleReset = () => {
    setFullName('')
    setEmail('')
    setOrganization('')
    setContext('')
    setSubmitted(false)
    setErrorMessage(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="max-w-lg border-subtle bg-surface"
        data-testid="demo-request-dialog"
      >
        {submitted ? (
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-success/60 bg-canvas">
                <CheckCircle2
                  className="h-5 w-5 text-success"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </div>
              <div>
                <DialogTitle>Demande enregistrée</DialogTitle>
                <DialogDescription>
                  Merci {fullName}. Votre demande de démonstration pour {organization} a bien été
                  prise en compte.
                </DialogDescription>
              </div>
            </div>
            <p className="rounded-md border border-subtle bg-canvas p-3 text-body text-secondary">
              Vous pouvez également créer votre organisation dès maintenant ou explorer le parcours
              interactif directement sur la page.
            </p>
            <DialogFooter>
              <Button variant="primary" size="md" onClick={handleReset}>
                Fermer
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <DialogHeader>
              <DialogTitle>Planifier une démonstration IRYX</DialogTitle>
              <DialogDescription>
                Présentez-nous votre contexte DFIR ou SOC pour organiser une session dédiée avec
                l&apos;équipe IRYX.
              </DialogDescription>
            </DialogHeader>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-sm border border-critical bg-canvas px-3 py-2 text-small text-primary"
              >
                {errorMessage}
              </p>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="demo-full-name"
                className="block text-body font-semibold text-primary"
              >
                Nom complet
              </label>
              <Input
                id="demo-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Amina Diallo"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="demo-email" className="block text-body font-semibold text-primary">
                Adresse électronique professionnelle
              </label>
              <Input
                id="demo-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="amina.diallo@organisation.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="demo-organization"
                className="block text-body font-semibold text-primary"
              >
                Organisation
              </label>
              <Input
                id="demo-organization"
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Ex. Banque Atlantique DFIR"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="demo-context" className="block text-body font-semibold text-primary">
                Contexte ou mode de déploiement souhaité
              </label>
              <Textarea
                id="demo-context"
                rows={3}
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="Ex. Pilote IRYX Cloud, intérêt IRYX Private On-Premise, analyse EVTX / Volatility 3..."
              />
            </div>

            <DialogFooter>
              <Button variant="ghost" size="md" onClick={() => handleClose(false)}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" size="md">
                Envoyer la demande
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
