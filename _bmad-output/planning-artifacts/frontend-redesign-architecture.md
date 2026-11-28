---
title: "Architecture Technique Front-End - Refonte V1 (Épics 10 à 15)"
version: "2.0.0"
date: "2026-11-28"
status: "validé"
supersedes:
  - "_bmad-output/planning-artifacts/frontend-architecture.md (palette 5 couleurs et suivi manuel F1-F5)"
  - "_bmad-output/planning-artifacts/frontend-epics.md (F1-F5)"
inputDocuments:
  - "sources-frontend/design/irix-design-tokens-v1.md"
  - "docs/frontend/16-refonte-design-system-et-ux-v1.md"
  - "docs/adr/ADR-0008-protocole-et-cadence-polling-http-retry-after.md"
  - "docs/adr/ADR-0011-transport-authentification.md"
  - "docs/contrat/openapi.json"
---

# Architecture Technique Front-End — Refonte V1 IRYX (Épics 10 à 15)

## 1. Cadre et Invariants

Ce document définit l'architecture cible de la refonte du frontend IRIX, découpée en **6 Épics BMAD numérotés 10 à 15** (à la suite des épics backend 1 à 9 dans `_bmad-output/implementation-artifacts/sprint-status.yaml`).

### 1.1 Invariants intangibles conservés
- **Sécurité ADR-0011** : Access token Bearer conservé **exclusivement en mémoire vive volatile** (`src/api/auth-memory.ts`). Interdiction absolue de `localStorage` et `sessionStorage` pour toute donnée de session ou métier.
- **Polling REST ADR-0008 & DP-05** : Cadence pilotée par l'en-tête `Retry-After` (3 s par défaut), arrêt immédiat sur statut terminal ou démontage du composant, recul exponentiel plafonné et coupure réseau prolongée avec bouton « Réessayer la connexion » (`DP-05`). Aucun WebSocket ni SSE.
- **Règles métier back-end (DP-01, DP-03, DP-04)** : Pagination chronologique serveur par blocs de 100 (`DP-01`), rapports compilés et scellés côté backend (`DP-03`), troncature d'aperçu à 500 lignes ou 64 Ko avec téléchargement direct (`DP-04`).
- **Langue & Poste de travail** : Français uniquement ; desktop-first minimum `1280×720` sans défilement horizontal.
- **Portes humaines inviolables** : H1 (plan), H2 (findings), H3 (pseudonymisation Presidio avant envoi externe).

### 1.2 Évolutions structurantes de la Refonte V1
1. **Design System `irix-design-tokens-v1.md`** : Remplacement de la palette 5 couleurs par les tokens CSS `--irix-*` (`#000000` canvas, `#1C1E23` surface, `#343741` raised, `#0B64DD`/`#508DFF` accent principal, `#48EFCF` agents IA uniquement, `#EFF35F` highlight rare, `#DC4E41` critical, `#F9B110` warning, `#7EB538` success provisoire R1). Zéro ombre portée ; focus ring `2px` `#508DFF` ; polices `Plus Jakarta Sans`, `Nunito Sans`, `JetBrains Mono`.
2. **Adoption effective de shadcn/ui / Radix UI (D-36)** : Création de `src/components/ui/` basé sur `@radix-ui/react-*` (`Dialog`, `Sheet`, `Tabs`, `Select`, `Tooltip`, `Toast`).
3. **Centralisation complète sur TanStack Query (D-31)** : Suppression de tous les pollings manuels (`useState` + `useEffect` + `setTimeout`) et du client parallèle `reportClient`. Création d'un registre `queryKeys` et d'un helper `usePollingQuery` partagés.
4. **Routage imbriqué réel (`AppShellLayout` + `CaseShellLayout`)** : Suppression de la duplication de `CaseSidebar`, `useCaseDetail` et de la gestion 403/404 dans chaque page.
5. **Levée de `DP-02` en Épic 15** : Intégration de la vue d'audit immuable (`GET /api/v1/cases/{case_id}/audit-trail`) pour les rôles `admin` et `investigator`.

---

## 2. Arborescence Cible (`frontend/`)

- `frontend/public/` : `favicon.svg` (issu de `Symbole • Double mouvement.png`).
- `frontend/e2e/` : Suites Playwright (`playwright.config.ts`, scénario nominal 10 étapes + audit + cas d'erreur).
- `frontend/src/` :
  - `assets/logos/` : Déclinaisons officielles du logo IRIX (`IRYX • Signature petits formats*` et `Symbole • Double mouvement*`).
  - `app/` : `App.tsx`, `queryClient.ts`, `queryKeys.ts`, `router.tsx`.
  - `styles/` : `tokens.json`, `tokens.ts`, `globals.css` (définissant toutes les variables `:root --irix-*` et `@media (prefers-reduced-motion: reduce)`).
  - `api/` : `schema.ts` (généré depuis `docs/contrat/openapi.json`), `client.ts` (unique client `openapi-fetch` + `authMiddleware`), `polling.ts` (helper ADR-0008 / DP-05), `auth*.ts`, `cases*.ts`.
  - `components/` :
    - `ui/` : Primitives Radix/shadcn (`Button`, `Card`, `Badge`, `Dialog`, `Sheet`, `Tabs`, `Select`, `Input`, `Textarea`, `Toaster`).
    - `feedback/` : `ErrorBoundary`, `LoadingFallback`, `StateView` (`EmptyState`, `ErrorState`, `ForbiddenState`, `NetworkCutoffState`).
    - `common/` : `AgentBadge`, `SeverityBadge`, `Sha256Hash`, `UtcTimestamp`, `HumanGateBanner`.
    - `layout/` : `AppShellLayout` (Sidebar globale persistante + Header contextuel 56 px), `CaseShellLayout` (Contexte dossier + navigation dynamique des étapes).
  - `features/` : `auth/`, `cases/`, `evidence/`, `plan/`, `run/`, `results/`, `review/`, `report/`, `audit/` (aucun import vers `pages/` ni `app/`).
  - `pages/` : `LoginPage`, `CasesPage`, `CaseContextPage`, `EvidencePage`, `PlanPage`, `RunPage`, `ResultsPage`, `ReviewPage`, `ReportPage`, `AuditPage`, `NotFoundPage`.

---

## 3. Arborescence des Routes et Navigation

| Route | Composant Page | Layout | Accès |
|---|---|---|---|
| `/` | Redirection (`<RootRedirect />`) | — | Public / Session vérifiée -> `/cases` ou `/login` |
| `/login` | `LoginPage` | Public | Public |
| `/cases` | `CasesPage` | `AuthGuard` -> `AppShellLayout` | Authentifié |
| `/cases/:caseId` | `CaseContextPage` | `AuthGuard` -> `AppShellLayout` -> `CaseShellLayout` | Membre du dossier |
| `/cases/:caseId/evidence` | `EvidencePage` | `CaseShellLayout` | Membre du dossier |
| `/cases/:caseId/evidence/:evidenceId` | `EvidencePage` (tiroir `Sheet`) | `CaseShellLayout` | Membre du dossier |
| `/cases/:caseId/plan` | `PlanPage` | `CaseShellLayout` | Membre (arbitrage analyste/admin/investigator) |
| `/cases/:caseId/run` | `RunPage` | `CaseShellLayout` | Membre du dossier |
| `/cases/:caseId/results` | `ResultsPage` (3 onglets) | `CaseShellLayout` | Membre du dossier |
| `/cases/:caseId/review` | `ReviewPage` (Portes H2 + H3) | `CaseShellLayout` | Analyste / Enquêteur / Admin |
| `/cases/:caseId/report` | `ReportPage` | `CaseShellLayout` | Membre du dossier |
| `/cases/:caseId/audit` | `AuditPage` (Épic 15) | `CaseShellLayout` | `admin` et `investigator` uniquement |
| `*` | `NotFoundPage` | Public | Tous |

---

## 4. Alignement Contrat Backend & Transition MSW

1. **Routes déjà implémentées côté Backend** (à consommer directement dès régénération `openapi.json` en Story 10.2) :
   - `GET /api/v1/organizations`, `GET /api/v1/organizations/{org_id}/members`
   - `POST /api/v1/organizations/{org_id}/cases`, `GET /api/v1/cases`, `GET /api/v1/cases/{case_id}`, `PATCH /api/v1/cases/{case_id}/status`
   - `POST /api/v1/cases/{case_id}/evidences`, `GET /api/v1/cases/{case_id}/evidences`, `GET /api/v1/cases/{case_id}/evidences/{evidence_id}`, `GET /api/v1/cases/{case_id}/evidences/{evidence_id}/ingestion-status`
   - `POST /api/v1/cases/{case_id}/investigations`, `GET /api/v1/cases/{case_id}/investigations`, `GET /api/v1/cases/{case_id}/investigations/{run_id}`, `GET /api/v1/cases/{case_id}/investigations/{run_id}/plan`, `POST .../gates/h1`, `POST .../resume`
   - `GET /api/v1/gateway/tools`, `GET .../tool-executions`, `GET .../observations`, `GET .../observations/{observation_id}`
   - `GET .../timeline`, `GET .../timeline/correlations`
   - `GET .../findings`, `POST .../findings/{finding_id}/review`, `POST .../gates/h2`
   - `GET .../anonymized-preview`, `POST .../gates/h3`
   - `GET .../reports`, `GET .../reports/{report_id}/download`
   - `GET .../audit-trail`
2. **Routes prévues côté Backend en cours d'implémentation** (simulées proprement par MSW jusqu'à livraison puis basculées épic par épic) :
   - Épic 11 : `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, enrichissement de `GET /api/v1/auth/me` (nom, rôle, organisation).
   - Épic 12 : `PATCH /api/v1/cases/{case_id}` (édition titre/description) et champs étendus (`incident_date`, `incident_type`, `affected_systems`, membres dossier).
   - Épic 13 : Contrôles étendus d'orchestration (`pause`, `cancel`, `retry-agent`) et métadonnées agent/progression sur `PhaseOut`.
   - Épic 14 : Déclenchement explicite de compilation rapport (`POST .../reports/generate`) si dissocié du graphe LangGraph.
