import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import fs from 'fs'
import path from 'path'
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Input,
  Textarea,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  TooltipProvider,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  Toaster,
  toast,
  clearToasts,
  StateView,
  LoadingSkeleton,
  EmptyState,
  ErrorState,
  ForbiddenState,
  NetworkCutoffState,
  AgentBadge,
  SeverityBadge,
  Sha256Hash,
  UtcTimestamp,
  HumanGateBanner,
} from '../components'

describe('Story 10.5 : Primitives UI Radix/shadcn, StateView et atomes métier IRIX', () => {
  beforeEach(() => {
    clearToasts()
  })

  afterEach(() => {
    cleanup()
    clearToasts()
    vi.restoreAllMocks()
  })

  describe('1. Accessibilité Dialog & Sheet (focus trap, Échap, restauration focus)', () => {
    it('piège le focus dans Dialog, ferme avec Échap et restaure le focus sur le déclencheur', async () => {
      const user = userEvent.setup({ delay: null })

      render(
        <div>
          <Button variant="ghost">Avant</Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button data-testid="open-dialog-btn">Ouvrir la modale</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Confirmation H1</DialogTitle>
                <DialogDescription>Vérifiez les étapes retenues.</DialogDescription>
              </DialogHeader>
              <Input aria-label="Motif" placeholder="Motif" />
              <DialogClose asChild>
                <Button variant="secondary">Annuler</Button>
              </DialogClose>
            </DialogContent>
          </Dialog>
        </div>,
      )

      const trigger = screen.getByTestId('open-dialog-btn')
      trigger.focus()
      await user.click(trigger)

      const dialog = await screen.findByRole('dialog')
      expect(dialog).toBeInTheDocument()
      expect(screen.getByText('Confirmation H1')).toBeInTheDocument()
      expect(dialog.contains(document.activeElement)).toBe(true)

      await user.tab()
      expect(dialog.contains(document.activeElement)).toBe(true)

      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      })
      expect(document.activeElement).toBe(trigger)
    })

    it('piège le focus dans Sheet, ferme avec Échap et restaure le focus sur le déclencheur', async () => {
      const user = userEvent.setup({ delay: null })

      render(
        <Sheet>
          <SheetTrigger asChild>
            <Button data-testid="open-sheet-btn">Inspecter</Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>Source forensique</SheetTitle>
              <SheetDescription>Inspection en lecture seule.</SheetDescription>
            </SheetHeader>
            <Button variant="outline">Action interne</Button>
          </SheetContent>
        </Sheet>,
      )

      const trigger = screen.getByTestId('open-sheet-btn')
      trigger.focus()
      await user.click(trigger)

      const sheet = await screen.findByRole('dialog')
      expect(sheet).toBeInTheDocument()
      expect(sheet.contains(document.activeElement)).toBe(true)

      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      })
      expect(document.activeElement).toBe(trigger)
    })
  })

  describe('2. Primitives Tabs, Select, Tooltip, Card, Input, Textarea et Toaster', () => {
    it('bascule entre les onglets Radix Tabs au clic et au clavier', async () => {
      const user = userEvent.setup({ delay: null })

      render(
        <Tabs defaultValue="chrono">
          <TabsList>
            <TabsTrigger value="chrono">Chronologie</TabsTrigger>
            <TabsTrigger value="hypotheses">Hypothèses</TabsTrigger>
          </TabsList>
          <TabsContent value="chrono">Vue chronologique</TabsContent>
          <TabsContent value="hypotheses">Vue hypothèses</TabsContent>
        </Tabs>,
      )

      expect(screen.getByText('Vue chronologique')).toBeVisible()
      await user.click(screen.getByRole('tab', { name: 'Hypothèses' }))
      expect(screen.getByText('Vue hypothèses')).toBeVisible()
    })

    it('sélectionne une valeur dans Radix Select et rend Card/Input/Textarea/Badge', async () => {
      const user = userEvent.setup({ delay: null })
      const onValueChange = vi.fn()

      render(
        <Card>
          <CardHeader>
            <CardTitle>Filtres</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Badge variant="primary">ACTIF</Badge>
            <Input aria-label="Recherche" placeholder="Rechercher" />
            <Textarea aria-label="Notes" placeholder="Notes" />
            <Select onValueChange={onValueChange}>
              <SelectTrigger aria-label="Statut">
                <SelectValue placeholder="Choisir un statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Ouvert</SelectItem>
                <SelectItem value="closed">Clôturé</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>,
      )

      await user.click(screen.getByRole('combobox', { name: 'Statut' }))
      await user.click(await screen.findByRole('option', { name: 'Clôturé' }))
      expect(onValueChange).toHaveBeenCalledWith('closed')
    })

    it('affiche un Tooltip et déclenche une notification Toast via Toaster', async () => {
      const user = userEvent.setup({ delay: null })

      render(
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                onClick={() =>
                  toast({
                    title: 'Dossier créé',
                    description: 'L’enquête est prête.',
                    variant: 'success',
                  })
                }
              >
                Info bulle
              </Button>
            </TooltipTrigger>
            <TooltipContent>Aide contextuelle</TooltipContent>
          </Tooltip>
          <Toaster />
        </TooltipProvider>,
      )

      await user.click(screen.getByRole('button', { name: 'Info bulle' }))
      expect(await screen.findByText('Dossier créé')).toBeInTheDocument()
      expect(screen.getByText('L’enquête est prête.')).toBeInTheDocument()
    })
  })

  describe('3. StateView et ses 5 états transverses obligatoires', () => {
    it('couvre loading, empty, error (avec réessai), forbidden, networkCutoff et nominal', async () => {
      const user = userEvent.setup({ delay: null })
      const onRetry = vi.fn()
      const onRetryConnection = vi.fn()
      const onEmptyAction = vi.fn()

      const { rerender } = render(<StateView state="loading" loadingLabel="Chargement test" />)
      expect(screen.getByTestId('state-loading-skeleton')).toBeInTheDocument()
      expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Chargement test')

      rerender(
        <StateView
          state="empty"
          emptyTitle="Aucun résultat"
          emptyDescription="Déposez une preuve."
          emptyAction={<Button onClick={onEmptyAction}>Ajouter</Button>}
        />,
      )
      expect(screen.getByTestId('state-empty')).toBeInTheDocument()
      expect(screen.getByText('Aucun résultat')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Ajouter' }))
      expect(onEmptyAction).toHaveBeenCalledTimes(1)

      rerender(
        <StateView state="error" errorMessage="Panne serveur 500." onRetry={onRetry} />,
      )
      expect(screen.getByTestId('state-error')).toBeInTheDocument()
      expect(screen.getByText('Panne serveur 500.')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Réessayer' }))
      expect(onRetry).toHaveBeenCalledTimes(1)

      rerender(<StateView state="forbidden" forbiddenMessage="Accès interdit au dossier." />)
      expect(screen.getByTestId('state-forbidden')).toBeInTheDocument()
      expect(screen.getByText('Accès interdit au dossier.')).toBeInTheDocument()

      rerender(<StateView state="networkCutoff" onRetryConnection={onRetryConnection} />)
      expect(screen.getByTestId('state-network-cutoff')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Réessayer la connexion' }))
      expect(onRetryConnection).toHaveBeenCalledTimes(1)

      rerender(
        <StateView state="nominal">
          <p>Contenu nominal</p>
        </StateView>,
      )
      expect(screen.getByText('Contenu nominal')).toBeInTheDocument()
    })

    it('expose les composants autonomes LoadingSkeleton, EmptyState, ErrorState, ForbiddenState et NetworkCutoffState', () => {
      render(
        <div>
          <LoadingSkeleton rows={2} />
          <EmptyState title="Vide" />
          <ErrorState message="Erreur" />
          <ForbiddenState />
          <NetworkCutoffState onRetryConnection={() => {}} />
        </div>,
      )
      expect(screen.getByTestId('state-loading-skeleton')).toBeInTheDocument()
      expect(screen.getByTestId('state-empty')).toBeInTheDocument()
      expect(screen.getByTestId('state-error')).toBeInTheDocument()
      expect(screen.getByTestId('state-forbidden')).toBeInTheDocument()
      expect(screen.getByTestId('state-network-cutoff')).toBeInTheDocument()
    })
  })

  describe('4. Atomes métier IRIX (AgentBadge, SeverityBadge, Sha256Hash, UtcTimestamp, HumanGateBanner)', () => {
    it('AgentBadge utilise exclusivement le token agent et une icône dédiée', () => {
      render(<AgentBadge label="Planner" data-testid="agent-badge" />)
      const badge = screen.getByTestId('agent-badge')
      expect(badge).toHaveTextContent('Planner')
      expect(badge.className).toContain('text-agent')
      expect(badge.className).toContain('border-agent')
    })

    it('SeverityBadge respecte la matrice WCAG 2.1 AA et le double signalement', () => {
      render(
        <div>
          <SeverityBadge severity="critical" data-testid="sev-critical" />
          <SeverityBadge severity="high" data-testid="sev-high" />
          <SeverityBadge severity="medium" data-testid="sev-medium" />
          <SeverityBadge severity="low" data-testid="sev-low" />
          <SeverityBadge severity="weird_code" data-testid="sev-unknown" />
        </div>,
      )

      const critical = screen.getByTestId('sev-critical')
      expect(critical).toHaveTextContent('CRITIQUE')
      // Matrice 4.3 : fond canvas + texte primary (#F8F8F8), jamais text-critical sur surface/raised
      expect(critical.className).toContain('bg-canvas')
      expect(critical.className).toContain('text-primary')
      expect(critical.className).not.toContain('bg-surface')
      expect(critical.className).not.toContain('bg-raised')
      expect(critical.className).not.toContain('text-critical')

      expect(screen.getByTestId('sev-high')).toHaveTextContent('ÉLEVÉE')
      expect(screen.getByTestId('sev-medium')).toHaveTextContent('MOYENNE')
      expect(screen.getByTestId('sev-low')).toHaveTextContent('FAIBLE')
      expect(screen.getByTestId('sev-unknown')).toHaveTextContent('ÉTAT INCONNU (weird_code)')
    })

    it('Sha256Hash affiche en font-mono et copie l’empreinte complète en un clic', async () => {
      const user = userEvent.setup({ delay: null })
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      })

      const fullHash = 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0'
      render(<Sha256Hash hash={fullHash} data-testid="sha-display" />)

      const hashEl = screen.getByTestId('sha-display')
      expect(hashEl).toHaveTextContent('a1b2c3d4...9abcdef0')
      expect(hashEl.closest('span')?.className).toContain('font-mono')

      await user.click(screen.getByRole('button', { name: /copier l'empreinte sha-256/i }))
      expect(writeText).toHaveBeenCalledWith(fullHash)
    })

    it('UtcTimestamp formate en UTC en font-mono et HumanGateBanner utilise warning', () => {
      render(
        <div>
          <UtcTimestamp value="2026-11-29T01:05:42Z" showSeconds data-testid="utc-ts" />
          <HumanGateBanner
            gate="H1"
            title="Arbitrage du plan"
            description="Validation humaine obligatoire."
          />
        </div>,
      )

      const ts = screen.getByTestId('utc-ts')
      expect(ts).toHaveTextContent('2026-11-29 01:05:42 UTC')
      expect(ts.className).toContain('font-mono')

      const banner = screen.getByTestId('human-gate-banner-h1')
      expect(banner).toHaveTextContent('Porte H1 — VALIDATION HUMAINE REQUISE')
      expect(banner.className).toContain('border-warning')
      expect(banner.className).not.toContain('text-agent')
    })

    it("n'utilise aucune icône générique de bouclier ou cadenas (R-I3) dans les composants 10.5", () => {
      const dirs = ['ui', 'common', 'feedback'].map((d) =>
        path.resolve(__dirname, '../components', d),
      )
      const forbiddenIcons = ['Shield', 'ShieldAlert', 'ShieldCheck', 'Lock']

      for (const dir of dirs) {
        for (const file of fs.readdirSync(dir)) {
          if (file === 'ErrorBoundary.tsx' || file === 'LoadingFallback.tsx') continue
          if (!file.endsWith('.tsx')) continue
          const content = fs.readFileSync(path.join(dir, file), 'utf-8')
          for (const icon of forbiddenIcons) {
            expect(content, `Icône interdite ${icon} trouvée dans ${file}`).not.toMatch(
              new RegExp(`\\b${icon}\\b`),
            )
          }
        }
      }
    })
  })
})
