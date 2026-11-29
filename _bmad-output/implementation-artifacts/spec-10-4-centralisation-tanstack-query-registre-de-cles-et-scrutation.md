---
title: 'Story 10.4 : Centralisation TanStack Query, registre de clés et scrutation ADR-0008 DP-05'
type: 'refactor'
created: '2026-11-29'
status: 'done'
baseline_commit: '1f79dc6b4e873bebcd01e3acb06ec45d7401b091'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-10-context.md'
  - '{project-root}/docs/adr/ADR-0008-protocole-et-cadence-polling-http-retry-after.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Les clés TanStack Query sont dispersées en littéraux dans plusieurs hooks (`useCases`, `useCaseDetail`, `useEvidenceDetail`, `useSourceDetail`), aucun helper partagé n'encapsule la scrutation REST `ADR-0008` / `DP-05`, et `reportService.ts` instancie un second client `openapi-fetch` (`reportClient`) au lieu d'utiliser `apiClient`.

**Approach:** Créer le registre hiérarchique `frontend/src/app/queryKeys.ts`, centraliser la scrutation REST dans `frontend/src/api/polling.ts` (`usePollingQuery` et utilitaires `Retry-After` / `DP-05`), supprimer `reportClient` au profit de `apiClient`, et raccorder les hooks TanStack Query existants sur `queryKeys`.

## Boundaries & Constraints

**Always:**
- Couvrir dans `queryKeys` tous les domaines cibles : `organizations`, `cases`, `evidence`, `plan`, `run`, `results`, `review`, `report`, `audit`, avec `queryKeys.cases.all = ['cases'] as const` pour préserver les invalidations existantes.
- Respecter ADR-0008 et DP-05 dans `polling.ts` : intervalle dérivé de `Retry-After` (3 s par défaut), arrêt immédiat sur état terminal, réponse `401`/`403` ou démontage, recul exponentiel plafonné à 15 s sur erreurs réseau, bascule `isNetworkCutoff` (`networkCutoff`) au seuil `DP05_MAX_CONSECUTIVE_NETWORK_ERRORS` (3) et reprise manuelle via `retryConnection`.
- Utiliser exclusivement `apiClient` (`src/api/client.ts`) dans `reportService.ts` en conservant le typage `ReportPaths` et le middleware d'authentification partagé.
- Ne jamais écrire dans `localStorage` ni `sessionStorage` et conserver le jeton d'accès en mémoire vive uniquement.
- Respecter la Definition of Done frontend (`typecheck`, `lint`, `format`, `test` à 0 dans `frontend/`).

**Never:**
- Utiliser WebSocket ou SSE, ni modifier `backend/`, `schema.ts` ou le contrat `openapi.json`.
- Migrer les hooks à scrutation manuelle (`useEvidence`, `usePlan`, `useRunSupervision`, `useReport`) prévus aux Épics 13 et 14.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Polling HTTP 202 + `Retry-After` | `Retry-After: 3` ou absent/invalide | Prochaine requête planifiée à `3000 ms` (repli `3 s` si absent/invalide) | Ignorer valeur `<= 0` ou non numérique |
| État terminal ou démontage | `isTerminal(data) === true` ou `unmount()` | Arrêt immédiat de `refetchInterval`, aucun appel réseau résiduel | Annulation native du timer |
| Arrêt auth `401` / `403` | Erreur avec `status: 401` ou `403` | Arrêt immédiat sans recul ni bascule `networkCutoff` ; `isUnauthorized` / `isForbidden` | Pas de réessai silencieux |
| Coupure réseau `DP-05` | 3 erreurs transport (`status: 0`) consécutives | Recul `6 s`, `12 s`, puis arrêt au 3e échec avec `isNetworkCutoff: true` | `retryConnection()` remet le compteur à 0 et relance |
| États d'interface `usePollingQuery` | Chargement, vide (`isEmpty`), erreur `5xx`, nominal | `viewState` exact (`loading`, `empty`, `error`, `nominal`), 0 écriture Storage | Exposition de `error` et `refetch` |
| Unification `reportService` | Appels `getReport`, `generateReport`, `getReportTask` | Routage via `apiClient` avec en-tête Bearer et `Retry-After` préservé | `ReportApiError` inchangée (401/403/404/5xx) |

</frozen-after-approval>

## Code Map

- `frontend/src/app/queryClient.ts` -- Client TanStack Query global (`staleTime` 30 s, `gcTime` 5 min, `retry: 1`, `refetchOnWindowFocus: false`).
- `frontend/src/app/queryKeys.ts` -- Nouveau registre hiérarchique des clés de cache par domaine.
- `frontend/src/api/client.ts` & `frontend/src/api/index.ts` -- Client HTTP unique `apiClient` (`authMiddleware`) et baril API.
- `frontend/src/api/polling.ts` -- Nouveaux utilitaires `Retry-After` / backoff `DP-05` et hook `usePollingQuery`.
- `frontend/src/features/report/services/reportService.ts` & `types.ts` -- Suppression de `reportClient` (`createClient<ReportPaths>`), bascule sur `apiClient` typé `ReportPaths`.
- `frontend/src/features/cases/hooks/{useCases,useCaseDetail,useCreateCase,useUpdateCase,useUpdateCaseStatus}.ts` -- Hooks déjà sous TanStack Query à raccorder sur `queryKeys.cases`.
- `frontend/src/features/evidence/hooks/useEvidenceDetail.ts` & `frontend/src/features/results/hooks/useSourceDetail.ts` -- Hooks `useQuery` à raccorder sur `queryKeys.evidence` et `queryKeys.results`.
- `frontend/src/test/{query-keys.test.ts,polling-dp05.test.tsx,report-f5-1.test.tsx,cases-f2-2-status.test.tsx}` -- Tests unitaires des clés, du polling ADR-0008/DP-05 et de non-régression.

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/app/queryKeys.ts` -- Créer le registre typé des clés hiérarchiques (`organizations`, `cases`, `evidence`, `plan`, `run`, `results`, `review`, `report`, `audit`) avec préfixes d'invalidation stables (`['cases']` pour `cases.all`) -- Centraliser les invalidations entre écrans.
- [x] `frontend/src/api/polling.ts` & `frontend/src/api/index.ts` -- Implémenter `readRetryAfterSeconds`, `resolvePollingIntervalMs`, `computePollingBackoffMs`, `usePollingQuery` (ADR-0008, `401`/`403`, arrêt terminal/démontage, compteur `DP-05`, `retryConnection`) et exporter depuis `src/api/index.ts` -- Factoriser la scrutation REST sans WebSocket ni SSE.
- [x] `frontend/src/features/report/services/reportService.ts` -- Supprimer `reportClient` et `createClient`, typer `apiClient` sur `ReportPaths` pour `getReport`, `generateReport` et `getReportTask` -- Garantir un client HTTP unique et un middleware d'authentification partagé.
- [x] `frontend/src/features/cases/hooks/*.ts`, `useEvidenceDetail.ts`, `useSourceDetail.ts` -- Remplacer les tableaux `queryKey` littéraux par les fabriques `queryKeys` correspondantes -- Éliminer les clés dispersées dans les hooks TanStack Query existants.
- [x] `frontend/src/test/query-keys.test.ts` & `frontend/src/test/polling-dp05.test.tsx` -- Tester l'unicité/hiérarchie des clés et tous les scénarios de la matrice I/O (HTTP 202 `Retry-After: 3`, états `loading`/`empty`/`error`/`401`/`403`/`networkCutoff`/`nominal`, démontage, `retryConnection`, zéro `localStorage`/`sessionStorage`, unicité `apiClient` sur `reportService`) -- Valider les critères d'acceptation.

**Acceptance Criteria:**
- Given une requête `usePollingQuery` recevant HTTP 202 avec `Retry-After: 3`, when le polling tourne, then l'intervalle suit `3000 ms`, s'arrête dès l'état terminal ou au démontage, et passe en `networkCutoff` après 3 erreurs transport avec reprise par `retryConnection`.
- Given les appels de `reportService.ts` (`getReport`, `generateReport`, `getReportTask`), when une requête part avec un jeton en mémoire ou expire en 401, then elle passe exclusivement par `apiClient` et son `authMiddleware` sans second client `openapi-fetch`.
- Given tous les tests unitaires `query-keys.test.ts`, `polling-dp05.test.tsx` et la suite existante, when `npm run typecheck`, `npm run lint`, `npm run format` et `npm test` s'exécutent, then aucune écriture Storage n'est constatée et toutes les vérifications sortent en code 0.

## Implementation Notes

- [frontend/src/app/queryKeys.ts](../../frontend/src/app/queryKeys.ts) : création du registre hiérarchique typé couvrant les 9 domaines (`organizations`, `cases`, `evidence`, `plan`, `run`, `results`, `review`, `report`, `audit`), avec `queryKeys.cases.all = ['cases']` pour préserver les invalidations existantes.
- [frontend/src/api/polling.ts](../../frontend/src/api/polling.ts) et [frontend/src/api/index.ts](../../frontend/src/api/index.ts) : création des utilitaires `readRetryAfterSeconds`, `resolvePollingIntervalMs`, `computePollingBackoffMs`, `extractPollingErrorStatus`, `isAuthStoppingStatus`, `isNetworkTransportError` et du hook `usePollingQuery` (ADR-0008 `Retry-After`, recul exponentiel plafonné à 15 s, arrêt sur statut terminal / démontage / `401` / `403`, seuil `DP-05` à 3 erreurs transport avec `networkCutoff` et `retryConnection` à référence stable sans double requête grâce à `refetchOnReconnect: false` et `enabled` indépendant de `isNetworkCutoff`).
- [frontend/src/features/report/services/reportService.ts](../../frontend/src/features/report/services/reportService.ts) : suppression de `reportClient` (`createClient<ReportPaths>`), routage exclusif via `apiClient` casté en `Client<ReportPaths>` et réutilisation de `readRetryAfterSeconds` / `ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS`.
- Raccordement des hooks TanStack Query existants sur `queryKeys` : [useCases.ts](../../frontend/src/features/cases/hooks/useCases.ts), [useCaseDetail.ts](../../frontend/src/features/cases/hooks/useCaseDetail.ts), [useCreateCase.ts](../../frontend/src/features/cases/hooks/useCreateCase.ts), [useUpdateCase.ts](../../frontend/src/features/cases/hooks/useUpdateCase.ts), [useUpdateCaseStatus.ts](../../frontend/src/features/cases/hooks/useUpdateCaseStatus.ts), [useEvidenceDetail.ts](../../frontend/src/features/evidence/hooks/useEvidenceDetail.ts) et [useSourceDetail.ts](../../frontend/src/features/results/hooks/useSourceDetail.ts).
- Tests et vérifications : ajout de [query-keys.test.ts](../../frontend/src/test/query-keys.test.ts) (3 tests) et [polling-dp05.test.tsx](../../frontend/src/test/polling-dp05.test.tsx) (8 tests). `npm run typecheck` (exit 0), `npm run lint` (exit 0, 0 erreur, 1 avertissement préexistant dans `useEvidence.ts:258`), `npm run format` (exit 0), `npx vitest run --poolOptions.forks.minForks=1 --poolOptions.forks.maxForks=2` (31 fichiers, 262/262 tests passés).

## Spec Change Log

## Review Triage Log

1. **[high — patch]** (`blind-hunter`) `frontend/src/api/polling.ts:354-386` basculait `isError: true`, `viewState: 'error'` et `isPollingActive: false` pendant les tentatives transitoires de recul transport (`consecutiveNetworkErrors` 1 et 2 avant `networkCutoff`). Corrigé par `isTransientTransportRetry` afin de conserver la scrutation active et d'éviter un état d'erreur terminal prématuré.
2. **[false / defer]** (`blind-hunter`) `useEvidence`, `usePlan`, `useRunSupervision` et `useReport` conservent leur polling manuel et leurs constantes `ADR0008_*` / `readRetryAfter` : la migration de ces 4 hooks est explicitement exclue de la Story 10.4 (Épics 13–14 dans `frontend-redesign-epics.md`), et le nettoyage de la duplication préexistante dans `features/{evidence,plan,review,run}` est consigné en report dans [deferred-work.md](./deferred-work.md).
3. **[medium — patch]** (`blind-hunter`) `frontend/src/app/queryKeys.ts:447` utilisait `20` comme taille de page par défaut alors que `DEFAULT_PAGE_SIZE` (`frontend/src/api/cases-types.ts:57`) vaut `10`. Corrigé en important `DEFAULT_PAGE_SIZE`.
4. **[low — patch]** (`blind-hunter`) `frontend/src/app/queryKeys.ts:487-518` passait `FilterKeyParams` brut sans normalisation, tandis que le raccordement des domaines restants relève des Épics 11–15. Ajout de `normalizeFilterParams` (suppression `null`/`undefined`/chaînes vides, `trim()` et tri déterministe des clés).
5. **[medium — patch]** (`blind-hunter`) `frontend/src/api/polling.ts:220-286` utilisait `JSON.stringify(queryKey)` (sensible à l'ordre des clés d'objet et non tolérant aux valeurs non JSON) et ne protégeait pas `wrappedQueryFn` contre une réponse tardive après changement de `queryKey` ou `enabled`. Corrigé via `serializeKeyValue` récursif trié et `generationRef`.
6. **[low — patch]** (`blind-hunter`) `frontend/src/api/polling.ts:341-347` permettait à `retryConnection()` de lancer une requête alors que `enabled === false` (`refetch()` en `networkCutoff` conserve cohérence sur échec transport via `consecutiveRef >= max`). Corrigé en gardant `retryConnection()` sur `enabledRef.current`.
7. **[low — patch]** (`blind-hunter`) `frontend/src/api/polling.ts:53-77, 124-134` interrompait `readRetryAfterSeconds` dès `retryAfterSeconds: null` même en présence de `.headers`, et `extractPollingErrorStatus` ne vérifiait pas `Number.isFinite` (`NaN`). Corrigés (fallthrough sur `.headers`, `Number.isFinite`, et JSDoc alignée sur les entiers > 0 d'ADR-0008).
8. **[low — patch]** (`blind-hunter`) `frontend/src/features/report/services/reportService.ts:91-177` jetait `ReportApiError` sans transmettre `readRetryAfterSeconds(response)`. Corrigé sur les réponses `401`, `403` et `!response.ok`.
9. **[false — rejeté]** (`blind-hunter`) `useUpdateCase` et `useUpdateCaseStatus` appellent `invalidateQueries({ queryKey: queryKeys.cases.all })` après `setQueryData` : comportement préexistant exigé explicitement par `frontend/src/test/cases-f2-2-status.test.tsx:162` (`expect(invalidateSpy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['cases'] }))`).
10. **[medium — patch]** (`blind-hunter`) `frontend/src/test/polling-dp05.test.tsx` ne couvrait pas les états pendant le recul transitoire, `enabled: false`, `continuePollingOnError` (404 `PLAN_NOT_FOUND`), l'isolation d'une requête obsolète au changement de clé, ni `Retry-After` sur `ReportApiError`. Complété dans `polling-dp05.test.tsx` (l'attente réelle 3 s sur le test MSW `apiClient` + `Retry-After: 3` reste volontaire pour tester le flux réseau réel sans timer factice, et `cases-f2-2-status.test.tsx` reste inchangé).

## Design Notes

- **Typage de `reportService.ts` sur `apiClient`** : `ReportPaths` reste isolé dans `features/report/types.ts` (routes simulées F5.1 non présentes dans `schema.ts` jusqu'en Story 14.3). Un simple cast de type vers `Client<ReportPaths>` sur `apiClient` évite tout `createClient` parallèle à l'exécution tout en conservant l'autocomplétion sur `ReportPaths`.
- **Comptage déterministe `DP-05` dans `usePollingQuery`** : encapsuler `queryFn` pour incrémenter le compteur d'erreurs transport uniquement lors d'un échec réel de requête (`retry: false`), et non dans `refetchInterval` qui est évalué à chaque rendu React.

## Verification

**Commands:**
- `cd frontend && npm run typecheck` -- exit 0 (`0` erreur)
- `cd frontend && npm run lint` -- exit 0 (`0` erreur, `1` avertissement préexistant dans `useEvidence.ts:258`)
- `cd frontend && npm run format` -- exit 0 (`All matched files use Prettier code style!`)
- `cd frontend && npx vitest run --poolOptions.forks.minForks=1 --poolOptions.forks.maxForks=2` -- exit 0 (`31 passed (31)`, `262 passed (262)`)
