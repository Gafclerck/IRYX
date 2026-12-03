import { render, type RenderOptions } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement, ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { Toaster } from '../../components/ui/Toast'
import { server } from '../mocks/server'

const activeQueryClients = new Set<QueryClient>()
const activeCleanupCallbacks = new Set<() => void>()

/**
 * Crée un QueryClient isolé pour les tests et l'enregistre pour annulation/purge
 * automatique en fin de test.
 */
export function createTestQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  })
  activeQueryClients.add(client)
  return client
}

/**
 * Annule les requêtes en vol et purge le cache de tous les QueryClient créés dans le test.
 */
export async function resetTestQueryClients(): Promise<void> {
  const clients = Array.from(activeQueryClients)
  activeQueryClients.clear()
  await Promise.all(clients.map((client) => client.cancelQueries()))
  clients.forEach((client) => client.clear())
}

/**
 * Enregistre un callback de nettoyage à exécuter dans afterEach global.
 */
export function registerTestCleanup(fn: () => void): void {
  activeCleanupCallbacks.add(fn)
}

export function runRegisteredTestCleanups(): void {
  const callbacks = Array.from(activeCleanupCallbacks)
  activeCleanupCallbacks.clear()
  callbacks.forEach((fn) => fn())
}

/**
 * Écoute les requêtes interceptées par MSW sans monkeypatcher globalThis.fetch.
 * L'abonnement est automatiquement nettoyé en fin de test.
 */
export function onMswRequest(listener: (request: Request) => void | Promise<void>): () => void {
  const handler = ({ request }: { request: Request }) => {
    void listener(request)
  }
  server.events.on('request:start', handler)
  const unsubscribe = () => {
    server.events.removeListener('request:start', handler)
  }
  registerTestCleanup(unsubscribe)
  return unsubscribe
}

/**
 * Retourne une instance userEvent sans délai artificiel inter-frappes.
 */
export function setupUser() {
  return userEvent.setup({ delay: null })
}

/**
 * Remplit rapidement un champ texte via focus + effacement + collage userEvent
 * (évite le coût O(N) événement par caractère sur les longues saisies en jsdom).
 */
export async function fillField(
  user: ReturnType<typeof userEvent.setup>,
  element: HTMLElement,
  value: string,
): Promise<void> {
  await user.click(element)
  await user.clear(element)
  if (value.length > 0) {
    await user.paste(value)
  }
}

export interface Deferred<T> {
  readonly promise: Promise<T>
  readonly resolve: (value: T | PromiseLike<T>) => void
  readonly reject: (reason?: unknown) => void
}

/**
 * Promesse contrôlable manuellement pour tester les états intermédiaires sans setTimeout.
 */
export function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

export interface RenderWithProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
  readonly queryClient?: QueryClient
  readonly initialEntries?: readonly string[]
  readonly withRouter?: boolean
  readonly withToaster?: boolean
}

export function renderWithProviders(
  ui: ReactElement,
  {
    queryClient = createTestQueryClient(),
    initialEntries = ['/'],
    withRouter = false,
    withToaster = false,
    ...renderOptions
  }: RenderWithProvidersOptions = {},
) {
  function Wrapper({ children }: { readonly children: ReactNode }) {
    const content = withRouter ? (
      <MemoryRouter initialEntries={[...initialEntries]}>{children}</MemoryRouter>
    ) : (
      children
    )
    return (
      <QueryClientProvider client={queryClient}>
        {content}
        {withToaster ? <Toaster /> : null}
      </QueryClientProvider>
    )
  }

  return {
    queryClient,
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
  }
}
