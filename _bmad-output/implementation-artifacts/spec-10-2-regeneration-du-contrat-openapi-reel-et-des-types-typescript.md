---
title: 'Story 10.2 : Régénération du contrat OpenAPI réel et des types TypeScript'
type: 'chore'
created: '2026-11-28'
status: 'done'
baseline_commit: 'a9334ba4be883d66d940c32bb0da8b106b84dff0'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-10-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `frontend/src/api/schema.ts` (26 routes) retarde sur `docs/contrat/openapi.json` (32 routes), lui-même incomplet face à `backend/src/iryx/main.py` (44 opérations incluant `/reports`, `/reports/{report_id}/download` et `/audit-trail`), créant un risque de divergence de typage avant la Story 10.4.

**Approach:** Exporter le schéma OpenAPI réel depuis `iryx.main:app` vers `docs/contrat/openapi.json` sans toucher au code backend, régénérer `frontend/src/api/schema.ts` via `npm run generate:api`, et garder isolés et documentés les types cibles des routes en attente (`auth/refresh`, `auth/logout`, `PATCH /cases/{id}`, `pause`/`cancel`) avec toutes les vérifications frontend au vert.

## Boundaries & Constraints

**Always:**
- Exporter `docs/contrat/openapi.json` depuis `iryx.main:app` (`app.openapi()`, UTF-8 sans BOM) sans modifier `backend/`.
- Régénérer `frontend/src/api/schema.ts` via `npm run generate:api` uniquement.
- Isoler et documenter les types cibles en attente (`contrat cible` / `à réaligner`) sans `any` globaux.
- Respecter l'encodage UTF-8 sans BOM et le formatage Prettier.

**Never:**
- Modifier un fichier source sous `backend/` ou `docs/contrat/auth-contrat-cible.yaml`.
- Éditer manuellement `frontend/src/api/schema.ts` (hors formatage Prettier si requis).
- Migrer les clients HTTP vers TanStack Query (périmètre Story 10.4) ou casser les 244 tests MSW.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Export OpenAPI | `iryx.main:app` avec `SECRET_KEY` factice | `docs/contrat/openapi.json` (UTF-8, indenté 2) avec 44 opérations | Si module manquant, synchroniser l'env `uv` |
| Génération TS | `npm run generate:api` | `schema.ts` couvre `/timeline`, `/timeline/correlations`, `/tool-executions`, `/findings/{finding_id}/review`, `/gates/h2`, `/gates/h3`, `/anonymized-preview`, `/reports`, `/reports/{report_id}/download`, `/audit-trail` | Appliquer `prettier --write` si `npm run format` échoue |
| Routes en attente | `auth/refresh`, `auth/logout`, `PATCH /cases/{id}`, `pause`/`cancel` absents | Types isolés (`auth-types.ts`, `cases-types.ts`, `features/run/`), `tsc --noEmit` vert | Adapter localement si un import de `schema.ts` diverge |

</frozen-after-approval>

## Code Map

- `backend/src/iryx/main.py` -- `app` (`create_app()`), 9 routeurs / 44 opérations (ne pas modifier).
- `backend/src/iryx/core/config.py` -- `Settings` (`SECRET_KEY` requis à l'import via `db/session.py` et `core/celery_app.py`).
- `docs/contrat/openapi.json` -- Contrat OpenAPI 3.1.0 cible (manque `/reports`, `/reports/{report_id}/download`, `/audit-trail`).
- `frontend/package.json` -- Scripts `generate:api`, `typecheck`, `lint`, `format`, `test`.
- `frontend/src/api/schema.ts` -- Types générés, importés par `api/client.ts`, `api/index.ts`, `features/{plan,results,review,run}/types.ts`, `test/mocks/handlers.ts`.
- `frontend/src/api/auth-types.ts` & `auth.ts` -- Types cibles `auth/refresh`, `auth/logout`.
- `frontend/src/api/cases-types.ts` & `cases.ts` -- Types `à réaligner` (`PATCH /cases/{id}`, `POST /cases`).
- `frontend/src/features/run/types.ts` & `services/runService.ts` -- Types `InvestigationRunOut`/`PhaseOut` et notes `pause`/`cancel`.
- `frontend/src/features/report/types.ts` -- `ReportPaths` isolé jusqu'en Story 10.4.

## Tasks & Acceptance

**Execution:**
- [x] `docs/contrat/openapi.json` -- Exporter `app.openapi()` depuis `iryx.main:app` via `uv` (`SECRET_KEY` défini, UTF-8 sans BOM, `ensure_ascii=False`, indent 2) -- Aligner le contrat sur les 44 opérations backend.
- [x] `frontend/src/api/schema.ts` -- Exécuter `npm run generate:api` (et `npx prettier --write src/api/schema.ts` si requis) -- Mettre à jour les types OpenAPI.
- [x] `frontend/src/api/` & `frontend/src/features/` -- Exécuter `npm run typecheck`, corriger/isoler tout écart sur les routes en attente (`auth/refresh`, `auth/logout`, `PATCH /cases/{id}`, `pause`/`cancel`) -- Garantir 0 erreur TS.
- [x] `frontend/` -- Exécuter `typecheck`, `lint`, `format`, `test` et vérifier la présence des 10 routes attendues dans `schema.ts` -- Confirmer la non-régression (244 tests).

**Acceptance Criteria:**
- Given `backend/` inchangé et `docs/contrat/openapi.json` réexporté, when `npm run generate:api && npm run typecheck` s'exécute, then `schema.ts` expose les 10 routes cibles (`/timeline`, `/timeline/correlations`, `/tool-executions`, `/findings/{finding_id}/review`, `/gates/h2`, `/gates/h3`, `/anonymized-preview`, `/reports`, `/reports/{report_id}/download`, `/audit-trail`) et `tsc --noEmit` passe sans erreur.
- Given les routes en attente (`auth/refresh`, `auth/logout`, `PATCH /cases/{id}`, `pause`/`cancel`), when la génération et les checks tournent, then leurs types restent isolés/documentés et `lint`, `format` et `test` (chargement, vide, erreur, 403, nominal) passent à 100 %.

## Implementation Notes

- Environnement Python `uv` synchronisé localement (`.venv/` ignoré par Git) sans aucune modification sous `backend/` ni `docs/contrat/auth-contrat-cible.yaml`.
- [docs/contrat/openapi.json](../../docs/contrat/openapi.json) réexporté depuis `iryx.main:app` (`app.openapi()`, UTF-8 sans BOM, `168 554` octets) : passe de 32 chemins / 41 opérations à 35 chemins / 44 opérations (ajout de `/api/v1/cases/{case_id}/audit-trail`, `/api/v1/cases/{case_id}/reports`, `/api/v1/cases/{case_id}/reports/{report_id}/download`).
- [frontend/src/api/schema.ts](../../frontend/src/api/schema.ts) régénéré via `npm run generate:api` (`openapi-typescript 7.13.0`) puis formaté via `npx prettier --write src/api/schema.ts` (UTF-8 sans BOM, `101 481` octets) ; les 10 routes cibles attendues sont présentes.
- Les types cibles des routes en attente (`auth/refresh`, `auth/logout`, `PATCH /cases/{id}`, `pause`/`cancel`, `ReportPaths`) restent isolés dans `auth-types.ts`, `cases-types.ts`, `features/run/` et `features/report/types.ts`.
- Vérifications post-édition (`cd frontend`) : `npm run typecheck` (exit 0), `npm run lint` (exit 0, 1 avertissement préexistant dans `useEvidence.ts:258`), `npm run format` (exit 0), `npm test` (exit 0 : `29 passed (29)`, `244 passed (244)`).
- Correctifs post-revue : ajout de `'waiting_h2'` et `'waiting_h3'` à `KNOWN_INVESTIGATION_PHASES` dans [frontend/src/features/plan/constants.ts](../../frontend/src/features/plan/constants.ts), chaînage de `prettier --write src/api/schema.ts` dans `generate:api` ([frontend/package.json](../../frontend/package.json)), puis réexécution complète de `generate:api`, `typecheck`, `lint`, `format` et `test` (`29 passed (29)`, `244 passed (244)`).

## Spec Change Log

## Review Triage Log

Revue en 3 couches (`blind-hunter`, `edge-case-hunter`, `verification-gap`) — `edge-case-hunter`: `[]` ; `verification-gap`: `No verification gaps found.` ; `blind-hunter`: 12 constats triés :

1. **[medium — patch]** `frontend/src/features/plan/constants.ts:41-57` (`KNOWN_INVESTIGATION_PHASES`) omet `'waiting_h2'` et `'waiting_h3'` ajoutés à `PhaseName` dans `schema.ts`, ce qui fait renvoyer `'État inconnu (...)'` (`isKnown: false`, `isTerminal: true`) par `formatInvestigationPhase` (`PlanDecisionViews.tsx:125`).
2. **[medium — defer]** `frontend/src/features/review/types.ts` et `reviewService.ts` conservent l'état préexistant « route H2 absente / à réaligner (E6) » (validé par `review-f4-8.test.tsx:83`), alors que `/findings/{finding_id}/review` et `/gates/h2` sont exposés dans `schema.ts` ; migration hors périmètre (Stories 10.4 / 14.2).
3. **[medium — defer]** `frontend/src/features/report/types.ts` et `reportService.ts` conservent les commentaires « aucune route de rapport » et `ReportFormat`/`ReportPaths` manuels (F5.1), alors que `/reports`, `/reports/{report_id}/download`, `ReportFormat` et `ReportOut` existent dans `schema.ts` ; migration prévue en Stories 10.4 / 14.3.
4. **[false — rejeté]** Absence d'exports `TimelineListResponse`, `TimelineEventOut`, `CorrelationGroupOut` et `ToolExecutionRead` dans `frontend/src/features/results/types.ts` : aucun appelant existant (`timelineService.ts` n'utilise qu'`ObservationListResponse`) et aucune divergence avant la Story 14.1.
5. **[false — rejeté]** `frontend/src/api/index.ts:12` n'exporte pas `components`/`operations` ni `AuditEventOut` : les modules features importent déjà directement depuis `api/schema`, et aucune vue/service d'audit n'existe avant l'Épic 15.
6. **[medium — defer]** Duplication manuelle préexistante de schémas contractuels dans `frontend/src/api/cases-types.ts` et `frontend/src/features/evidence/types.ts` (réfutation sur `CaseOut.evidence_count` : `cases-types.ts:13` précise explicitement « enrichi du décompte des preuves scellées ») ; alignement prévu en Story 10.4 / Épics 12–13.
7. **[medium — defer]** Paramètres `case_id`/`report_id` sans `format: uuid` et `format` query non typé `ReportFormat` sur `/reports` dans `openapi.json` et `schema.ts` : reflète fidèlement `backend/src/iryx/reporting/router.py:49,53-56,114-115`, que l'Intent interdit de modifier.
8. **[medium — defer]** Schéma `200` `'application/json': { type: 'string' }` sur `/reports/{report_id}/download` et absence de réponses `401`/`403`/`404` dans `openapi.json` : provient de `backend/src/iryx/reporting/router.py:97-111` et `audit/router.py`, intouchables selon l'Intent.
9. **[false — rejeté]** Écart de statut entre `sprint-status.yaml` (`in-progress`) et `spec-10-2` (`in-review`, non suivi) : état transitoire normal entre `step-03` et `step-05` avant clôture de la revue et finalisation.
10. **[medium — patch]** `frontend/package.json:15` (`"generate:api": "openapi-typescript ../docs/contrat/openapi.json -o src/api/schema.ts"`) produit un fichier non formaté qui fait échouer `npm run format` s'il est exécuté seul ; corriger en chaînant `&& prettier --write src/api/schema.ts` (l'ajout d'un test CI de dérive OpenAPI est hors demande).
11. **[false — rejeté]** Absence de handlers MSW pour les 10 routes nouvellement exposées dans `frontend/src/test/mocks/handlers.ts` : aucune d'elles n'est appelée par les services ou tests actuels (consommation prévue en Stories 10.4, 14.x et 15.1).
12. **[low — defer]** Casts préexistants dans `frontend/src/api/cases.ts:387` (`updateCaseStatus` sur une route déjà typée dans `schema.ts`) ; `cases.ts:66` (`search as never`) reste requis tant que `search` manque dans `GET /api/v1/cases`. Nettoyage différé à Story 10.4 / Épic 12.

## Design Notes

- L'import de `iryx.main:app` instancie `Settings` (sans connexion DB/Redis active) ; seule `SECRET_KEY` est sans défaut.
- Les clients `auth.ts`, `cases.ts` et `reportService.ts` restent inchangés jusqu'à la refonte TanStack Query (Story 10.4).

## Verification

**Commands:**
- `cd frontend && npm run generate:api` -- expected: code 0.
- `cd frontend && npm run typecheck` -- expected: code 0 (`0` erreur).
- `cd frontend && npm run lint` -- expected: code 0 (`0` erreur).
- `cd frontend && npm run format` -- expected: code 0.
- `cd frontend && npm test` -- expected: code 0 (`29 passed`, `244 passed`).
