---
status: validé
project: IRYX
scope: Frontend Redesign V1
version: 2.0.0
created: 2026-11-28
updated: 2026-11-28
supersedes: _bmad-output/planning-artifacts/frontend-epics.md
inputDocuments:
  - _bmad-output/planning-artifacts/frontend-redesign-architecture.md
  - sources-frontend/design/irix-design-tokens-v1.md
  - docs/frontend/16-refonte-design-system-et-ux-v1.md
  - docs/adr/ADR-0008-protocole-et-cadence-polling-http-retry-after.md
  - docs/adr/ADR-0011-transport-authentification.md
---

# IRYX Front-End — Épics et Stories de Refonte V1 (Epics 10 à 15)

Ce document définit la roadmap BMAD officielle de la refonte UX/UI et architecturale du frontend IRIX, en continuité numérique des épics backend (`Epic 1` à `Epic 9` dans `epics.md`), afin de permettre le pilotage natif via `bmad-sprint-planning`, `bmad-build` et `bmad-code-review` sans altérer l'historique backend.

Règles transverses à toutes les stories :
- Couverture obligatoire des **5 états d'interface** : chargement, vide, erreur, accès refusé, nominal.
- Conformité stricte au Design System `sources-frontend/design/irix-design-tokens-v1.md` (`--irix-*`, zéro ombre portée, focus ring `2px` `#508DFF`, double signalement icône + libellé, aucun bouclier/cadenas générique, `#48EFCF` réservé exclusivement aux agents IA).
- Sécurité ADR-0011 : aucune écriture de jeton ou donnée métier dans `localStorage` ni `sessionStorage`.
- Langue française unique ; résolution minimale `1280×720` sans défilement horizontal.

---

## Epic 10: Socle Design System V1, Contrat OpenAPI et TanStack Query

Objectif : Assainir la suite de tests existante, synchroniser `docs/contrat/openapi.json` avec le backend réel, installer le Design System V1 (`--irix-*`, polices, logos), centraliser TanStack Query (`queryKeys` et polling ADR-0008 / DP-05) et fournir les primitives UI accessibles Radix/shadcn.

### Story 10.1: Assainissement de la baseline tests et encodage UTF-8

En tant que Développeur frontend,
Je veux corriger les 12 tests en échec liés à l'encodage UTF-8 (mojibake) et aux assertions de pagination/recherche dans la suite existante,
Afin de disposer d'une base de non-régression 100 % verte avant de lancer la refonte visuelle et structurelle.

**Modifications techniques :**
- Corriger l'encodage UTF-8 des messages français dans `frontend/src/test/mocks/handlers.ts` et des assertions défaillantes dans `frontend/src/test/cases-f1-6.test.tsx`.
- Préserver intégralement les tests de sécurité (`auth-token-storage.test.ts`, `secure-client-f1-3.test.ts`, `silent-refresh-f1-4.test.ts`, `auth-guard.test.tsx`).

**Critères d'acceptation :**
- Étant donné la suite de tests Vitest exécutée dans `frontend/`, Quand on lance `npm test`, Alors les 29 fichiers (244 tests) passent à 100 % sans erreur d'encodage ni timeout.
- Et `npm run typecheck` et `npm run lint` passent sans erreur ni avertissement bloquant.
- Et les 5 états (chargement, vide, erreur, accès refusé, nominal) couverts par les tests existants restent intégralement validés.

### Story 10.2: Régénération du contrat OpenAPI réel et des types TypeScript

En tant que Développeur frontend,
Je veux régénérer `docs/contrat/openapi.json` à partir de l'application FastAPI réelle (`backend/src/iryx/main.py`) puis régénérer `frontend/src/api/schema.ts`,
Afin que le frontend s'appuie sur l'ensemble des endpoints backend existants sans divergence de typage.

**Modifications techniques :**
- Exporter le schéma OpenAPI depuis `iryx.main:app` vers `docs/contrat/openapi.json` sans modifier le code backend.
- Exécuter `npm run generate:api` pour mettre à jour `frontend/src/api/schema.ts`.
- Adapter ou isoler proprement les types cibles pour les routes backend en attente d'implémentation (`auth/refresh`, `auth/logout`, `PATCH /cases/{id}`, contrôles `pause`/`cancel`) afin que `tsc --noEmit` reste vert.

**Critères d'acceptation :**
- Étant donné `docs/contrat/openapi.json` mis à jour, Quand `npm run generate:api && npm run typecheck` est exécuté, Alors `schema.ts` inclut les routes `/timeline`, `/timeline/correlations`, `/tool-executions`, `/findings/{id}/review`, `/gates/h2`, `/gates/h3`, `/anonymized-preview`, `/reports`, `/reports/{id}/download` et `/audit-trail`, et la compilation passe avec 0 erreur.
- Et en cas d'indisponibilité ou d'écart sur une route non encore livrée côté serveur, les types cibles restent isolés et documentés sans casser les tests existants (chargement, vide, erreur, 403, nominal).

### Story 10.3: Migration Design Tokens V1, typographies et déclinaisons du logo IRIX

En tant que UX/UI Designer & Développeur frontend,
Je veux remplacer les 5 anciens tokens par les variables CSS `--irix-*` de `sources-frontend/design/irix-design-tokens-v1.md`, charger les polices officielles et intégrer les 8 déclinaisons du logo IRIX,
Afin d'ancrer l'identité visuelle professionnelle sur toute l'application.

**Modifications techniques :**
- Mettre à jour `frontend/src/styles/globals.css`, `tokens.json`, `tokens.ts` et `tailwind.config.ts` avec tous les tokens sémantiques `--irix-*` (`bg-canvas`, `bg-surface`, `bg-raised`, `text-primary`, `text-secondary`, `border-subtle`, `border-control`, `primary-fill`, `primary-text`, `agent`, `highlight`, `critical`, `warning`, `success`, `chart-1`..`5`).
- Configurer `Plus Jakarta Sans`, `Nunito Sans` et `JetBrains Mono` (et vérifier les accents français et caractères d'Afrique de l'Ouest).
- Copier et organiser les 8 logos de `sources-frontend/` dans `frontend/src/assets/logos/` et remplacer `frontend/public/favicon.svg`.
- Mettre à jour `frontend/src/test/theme.test.ts` et `components-color.test.ts` pour valider les tokens `--irix-*` et interdire les valeurs hexadécimales en dur dans les composants.

**Critères d'acceptation :**
- Étant donné l'application montée, Quand une vue est rendue, Alors le fond de page utilise `--irix-color-bg-canvas` (`#000000`), aucune ombre portée n'est appliquée et les composants lisent uniquement les tokens sémantiques.
- Et les tests `theme.test.ts` et `components-color.test.ts` vérifient l'absence de couleur hexadécimale codée en dur dans `src/components`, `src/features` et `src/pages`.
- Et le focus clavier sur tout élément interactif affiche un anneau `2px` `--irix-color-primary-text` (`#508DFF`) avec décalage `2px`.

### Story 10.4: Centralisation TanStack Query, registre de clés et scrutation ADR-0008 DP-05

En tant que Architecte frontend,
Je veux centraliser le registre `queryKeys`, un helper réutilisable de polling REST (`ADR-0008` / `DP-05`) et unifier tous les appels sur le client `apiClient` unique,
Afin d'éliminer les hooks de polling manuels dupliqués et garantir des invalidations cohérentes entre les écrans.

**Modifications techniques :**
- Créer `frontend/src/app/queryKeys.ts` regroupant toutes les clés hiérarchiques (`organizations`, `cases`, `evidence`, `plan`, `run`, `results`, `review`, `report`, `audit`).
- Créer `frontend/src/api/polling.ts` (`usePollingQuery` / utilitaires `Retry-After` et compteur d'erreurs consécutives `DP-05` avec `retryConnection` et arrêt terminal automatique).
- Supprimer le second client parallèle `reportClient` de `frontend/src/features/report/services/reportService.ts` pour utiliser exclusivement `apiClient` (`src/api/client.ts`).

**Critères d'acceptation :**
- Étant donné une requête en polling recevant HTTP 202 avec `Retry-After: 3`, Quand `usePollingQuery` s'exécute, Alors l'intervalle suit `Retry-After`, s'interrompt dès l'état terminal ou au démontage du composant, et passe en état `networkCutoff` (`DP-05`) avec `retryConnection` après erreurs réseau consécutives.
- Et un test unitaire valide les états chargement, vide, erreur, 401/403 (arrêt immédiat) et nominal sans aucune écriture dans `localStorage`/`sessionStorage`.

### Story 10.5: Primitives UI Radix shadcn et composants d'états transverses unifiés

En tant que Développeur frontend,
Je veux installer les primitives accessibles Radix UI (`Dialog`, `Sheet`, `Tabs`, `Select`, `Tooltip`, `Toast`) dans `src/components/ui/` et créer les composants transverses `StateView` et atomes métier IRIX,
Afin de supprimer les modales, tiroirs et vues d'erreur dupliqués d'une page à l'autre.

**Modifications techniques :**
- Installer les packages `@radix-ui/react-*` nécessaires et créer les primitives stylées `--irix-*` dans `frontend/src/components/ui/`.
- Créer `frontend/src/components/feedback/StateView.tsx` (`EmptyState`, `ErrorState`, `ForbiddenState`, `NetworkCutoffState`, `LoadingSkeleton`).
- Créer `frontend/src/components/common/` : `AgentBadge` (`--irix-color-agent` `#48EFCF`), `SeverityBadge` (conforme matrice de contraste section 4.3, double signalement icône + libellé majuscule), `Sha256Hash` (`font-mono` + copie 1-clic), `UtcTimestamp` (`font-mono`), `HumanGateBanner`.

**Critères d'acceptation :**
- Étant donné les primitives `Dialog` et `Sheet`, Quand elles sont ouvertes au clavier, Alors le focus est piégé à l'intérieur, `Échap` ferme le panneau et restaure le focus sur l'élément déclencheur.
- Et `AgentBadge` utilise exclusivement `--irix-color-agent` (`#48EFCF`), `SeverityBadge` respecte la matrice WCAG 2.1 (jamais `critical` en texte courant sur `bg-surface`/`bg-raised`), et aucune icône de bouclier ou cadenas générique n'est utilisée (`R-I3`).
- Et les 5 états de `StateView` sont testés unitairement dans Vitest.

---

## Epic 11: AppShell Persistant, CaseShell Imbriqué et Authentification

Objectif : Mettre en place la navigation globale persistante à deux niveaux (`AppShellLayout` + `CaseShellLayout`), centraliser le contexte de dossier et refondre les écrans d'authentification et d'erreur 404.

### Story 11.1: Refonte de l'écran de connexion, redirection racine et page 404

En tant que Analyste SOC ou Enquêteur DFIR,
Je veux accéder à un écran `/login` conforme au nouveau Design System avec le logo IRIX officiel et être automatiquement redirigé depuis `/` vers `/cases` si ma session est active,
Afin de démarrer mon travail rapidement dans un cadre sobre et sécurisé.

**Modifications techniques :**
- Ajouter un composant de redirection sur `/` dans `frontend/src/app/router.tsx` vérifiant la session (et DP-06 si applicable) avant de router vers `/cases` ou `/login`.
- Refondre `LoginPage.tsx`, `LoginForm.tsx` et `NotFoundPage.tsx` avec `bg-canvas`, carte `bg-surface`, logo `IRYX • Signature petits formats.png` (*Periwinkle*), champs `border-control` (`#A7A9AC`), bouton `#0B64DD`, et alertes `critical` associant icône et libellé.

**Critères d'acceptation :**
- Étant donné un utilisateur déjà authentifié ouvrant `/`, Quand le routeur résout l'URL, Alors il est orienté vers `/cases` sans afficher le formulaire de connexion.
- Et les états chargement (bouton désactivé + spinner), vide, erreur 401 (« Identifiants incorrects »), accès refusé 403 (« Compte inactif... ») et nominal fonctionnent sans stockage dans `localStorage` ni `sessionStorage`.

### Story 11.2: Layout global AppShell persistant, organisation active et notifications Toast

En tant que Utilisateur authentifié,
Je veux disposer d'une barre latérale globale persistante (extensible et repliable) affichant le logo IRIX, mon organisation active, mon identité et un système global de notifications Toast,
Afin de me repérer dans toute l'application sans perdre d'espace vertical.

**Modifications techniques :**
- Remplacer `AuthenticatedLayout` et `TopBar` par `AppShellLayout` (`GlobalSidebar` 248 px ↔ 64 px + `ContextHeader` 56 px + `Toaster` Radix dans `App.tsx`).
- Charger `GET /api/v1/organizations` via TanStack Query pour afficher (et sélectionner si multiple) l'organisation active et exposer son `org_id` via contexte léger au reste du shell.
- Intégrer `IRYX • Signature petits formats-3.png` (mode étendu) et `Symbole • Double mouvement-1.png` (mode replié) ; conserver l'action « Se déconnecter » (`performLogout` + `queryClient.clear()`).

**Critères d'acceptation :**
- Étant donné un utilisateur authentifié sur `/cases` ou `/cases/:caseId/*`, Quand il replie ou déplie la sidebar globale, Alors l'interface reste sans défilement horizontal à `1280×720`.
- Et les états chargement (squelette org/utilisateur), vide (organisation non rattachée), erreur (échec déconnexion avec purge locale forcée), accès refusé (`AuthGuard` → `/login`) et nominal passent en test composant.

### Story 11.3: CaseShellLayout imbriqué et barre latérale dynamique d'enquête

En tant que Enquêteur DFIR,
Je veux que toutes les routes `/cases/:caseId/*` partagent un layout parent unique affichant en temps réel la progression de chaque étape et porte humaine dans la sidebar,
Afin de naviguer fluidement entre les vues sans perte d'état actif ni flash de chargement.

**Modifications techniques :**
- Introduire `CaseShellLayout` comme route parent de `/cases/:caseId/*` dans `frontend/src/app/router.tsx`.
- Centraliser une seule fois `useCaseDetail`, la détection `isReadOnly`, la gestion 403 (redirection `/cases` + Toast), 404 et 5xx (`StateView`).
- Supprimer `<CaseSidebar />`, les fils d'Ariane et les bannières d'erreur dupliqués dans les pages enfants.
- Corriger les correspondances de routes actives dans la sidebar : `/cases/:caseId` (Contexte), `/evidence`, `/plan`, `/run` (désormais visible et actif), `/results`, `/review` et `/report` (clairement distingués).

**Critères d'acceptation :**
- Étant donné un enquêteur naviguant sur `/cases/:caseId/run` ou `/cases/:caseId/report`, Quand la route est active, Alors l'entrée correspondante dans la sidebar est surlignée (`--irix-color-primary-text`) et affiche son état courant.
- Et en cas de HTTP 403 ou 404 sur n'importe quelle sous-route `/cases/:caseId/*`, `CaseShellLayout` bloque l'affichage de `<Outlet />` et rend `ForbiddenState` ou l'écran 404 neutre sans fuite de données.

---

## Epic 12: Pilotage des Enquêtes et Vue Contexte Hiérarchisée

Objectif : Transformer `/cases` en un véritable poste de pilotage des enquêtes (KPIs, filtres, tri, correction du blocage à 0 dossier) et réorganiser `/cases/:caseId` en vue d'ensemble claire et structurée.

### Story 12.1: Tableau de bord des enquêtes avec synthèse KPI, filtres, tri et correction état vide

En tant que Analyste SOC ou RSSI,
Je veux filtrer les enquêtes par statut, les trier, consulter des compteurs de synthèse et pouvoir créer un premier dossier même quand l'organisation est vide,
Afin de piloter et prioriser efficacement les investigations en cours.

**Modifications techniques :**
- Refondre `frontend/src/pages/CasesPage.tsx`, `CasesSearchBar.tsx` et `CasesEmptyState.tsx`.
- Corriger le bug `showCreateButton` : le bouton primaire `#0B64DD` « Nouvelle enquête » et le CTA de `CasesEmptyState` sont toujours disponibles pour les profils habilités.
- Ajouter 4 cartes de synthèse (`bg-surface`) et des filtres par statut (`Tous`, `Ouvert`, `En cours`, `En revue`, `Clôturé`) + tri, avec réinitialisation à la page 1 sur changement de filtre/recherche.

**Critères d'acceptation :**
- Étant donné une organisation sans aucun dossier (`total === 0`), Quand `/cases` est affiché, Alors l'état vide présente le symbole neutre et un bouton fonctionnel « Créer votre première enquête ».
- Et les états chargement (squelettes tableau), vide (recherche sans résultat ou 0 dossier), erreur (bandeau + « Réessayer »), accès refusé (403) et nominal sont testés.

### Story 12.2: Tableau enrichi des enquêtes et modale de création alignée sur les organisations

En tant que Enquêteur DFIR,
Je veux consulter les dossiers dans un tableau hiérarchisé avec badges de statut normalisés et créer un dossier via une modale Radix accessible raccordée à `POST /api/v1/organizations/{org_id}/cases`,
Afin d'ouvrir une nouvelle enquête sans divergence de route ni perte de saisie.

**Modifications techniques :**
- Refondre `CasesTable.tsx` et `CasesPagination.tsx` (`bg-surface`, survol `bg-raised`, police `JetBrains Mono` pour les horodatages UTC et compteurs, actions rapides).
- Migrer `CreateCaseModal.tsx` sur Radix `Dialog` ; raccorder `createCase` (`src/api/cases.ts`) sur `POST /api/v1/organizations/{org_id}/cases` en utilisant l'`org_id` actif de `AppShellLayout` (et aligner le schéma sur `CaseCreate` / champs étendus si disponibles côté serveur).

**Critères d'acceptation :**
- Étant donné une création soumise avec succès, Quand la réponse HTTP 201 revient, Alors la modale se ferme, `queryKeys.cases` est invalidé, un Toast confirme la création et la route bascule vers `/cases/:caseId`.
- Et en cas d'erreur de validation (400/422), d'interdiction (403) ou de panne (5xx/réseau), la modale reste ouverte avec toutes les saisies préservées en mémoire (`NFR-ERR-02`).

### Story 12.3: Refonte de la vue Contexte et Vue d'ensemble du dossier

En tant que Enquêteur DFIR,
Je veux visualiser sur `/cases/:caseId` une synthèse claire du dossier (statut, avancement dans les étapes, prochaine action recommandée, métadonnées, membres) et modifier les informations éditables sans pollution technique,
Afin de comprendre immédiatement où en est l'enquête et quoi faire ensuite.

**Modifications techniques :**
- Refondre `CaseContextPage.tsx`, `CaseContextView.tsx`, `CaseContextEditForm.tsx`, `CaseStatusSelector.tsx` et `CaseMembersList.tsx`.
- Ajouter une carte « État de l'investigation & Prochaine action » synthétisant preuves intègres, session active et lien direct vers l'étape suivante.
- Retirer les mentions internes « à réaligner » visibles à l'écran ; activer l'édition en ligne sur `PATCH /api/v1/cases/{case_id}` (ou afficher proprement le mode lecture seule sur les champs non encore ouverts côté serveur).

**Critères d'acceptation :**
- Étant donné un profil `viewer`, Quand il consulte `/cases/:caseId`, Alors le sélecteur de statut et les actions d'édition sont désactivés proprement en lecture seule.
- Et lors d'un changement de statut valide (`PATCH .../status`), l'invalidation TanStack Query actualise simultanément la vue Contexte, le header et la sidebar ; une erreur serveur restaure le statut précédent et affiche un Toast/alerte.

---

## Epic 13: Chaîne Preuves, Planification H1 et Console des Agents

Objectif : Finaliser la migration TanStack Query sur les écrans d'acquisition et d'orchestration, corriger le démarrage réel d'investigation et distinguer visuellement les actions IA (`#48EFCF`) des validations humaines.

### Story 13.1: Refonte du registre des preuves, tiroir Sheet et lancement réel d'investigation

En tant que Analyste SOC ou Enquêteur DFIR,
Je veux téléverser des preuves avec progression XHR, inspecter leurs empreintes dans un tiroir `Sheet` accessible et lancer réellement une session d'investigation lorsque au moins une preuve est intègre,
Afin de démarrer l'analyse IA de manière fiable.

**Modifications techniques :**
- Migrer `useEvidence` et `useEvidenceDetail` vers TanStack Query (`usePollingQuery` ADR-0008 / DP-05).
- Refondre `EvidencePage.tsx`, `EvidenceDropZone.tsx`, `EvidenceUploadList.tsx`, `EvidenceTable.tsx` et `EvidenceDetailDrawer.tsx` (sur Radix `Sheet`, SHA-256 en `JetBrains Mono`, troncature DP-04 500 lignes / 64 Ko).
- Câbler le bouton « Lancer l'analyse » sur `POST /api/v1/cases/{case_id}/investigations` avant redirection vers `/cases/:caseId/plan`.

**Critères d'acceptation :**
- Étant donné au moins une preuve au statut `completed` (« INTÈGRE »), Quand l'analyste clique sur « Lancer l'analyse », Alors une requête `POST /investigations` est émise avec état de chargement puis navigation vers `/plan` (et gestion d'erreur 4xx/5xx sans perte de contexte).
- Et les 5 états du registre et du tiroir (`Sheet` avec URL `/evidence/:evidenceId`, fermeture `Échap` + restauration du focus) passent tous les tests Vitest.

### Story 13.2: Refonte de la planification forensique et arbitrage de la porte H1

En tant que Enquêteur DFIR,
Je veux consulter la stratégie proposée par l'agent Planner clairement identifiée comme proposition IA, retirer des étapes superflues si besoin et arbitrer la porte H1 via un dialogue de confirmation Radix,
Afin de contrôler strictement les outils exécutés.

**Modifications techniques :**
- Migrer `usePlan` et `useH1Decision` vers TanStack Query (`usePollingQuery` sur 404 `PLAN_NOT_FOUND` + `Retry-After`).
- Refondre `PlanPage.tsx`, `PlanStepList.tsx` et `PlanDecisionDialog.tsx` (Radix `Dialog`) : marqueur `#48EFCF` (`AgentBadge` Planner), encart Porte H1 (`#F9B110`), bouton de validation `#0B64DD`.
- Gérer les réponses 409 (affichage de l'état réel serveur + bouton rafraîchir) et le refus motivé (`Zod`) relançant la planification.

**Critères d'acceptation :**
- Étant donné un plan prêt, Quand l'analyste retire une étape puis confirme dans le dialogue H1, Alors `POST .../gates/h1` envoie `decision: 'modify'` avec les seules étapes retenues, passe le plan en lecture seule et invalide `queryKeys.run`.
- Et un profil `viewer` voit le plan en lecture seule sans actions H1 ; les états planning, vide, erreur, 403, 409 et DP-05 sont validés.

### Story 13.3: Refonte de la console d'exécution des agents et journal UTC filtrable

En tant que Analyste SOC,
Je veux superviser en temps réel chaque agent de la chaîne dans des cartes distinctes marquées IA (`#48EFCF`) accompagnées d'un journal d'activité UTC filtrable,
Afin d'identifier instantanément la phase active, les reprises possibles et tout échec partiel.

**Modifications techniques :**
- Migrer `useRunSupervision` et `useRunControls` vers TanStack Query (`usePollingQuery` ADR-0008 / DP-05).
- Refondre `RunPage.tsx`, `AgentCard.tsx`, `ActivityLog.tsx` et `RunCancelDialog.tsx` (Radix `Dialog`).
- Appliquer les badges de statut conformes à la matrice de contraste (section 4.3 de `irix-design-tokens-v1.md`) ; ajouter un filtre par agent sur le journal `JetBrains Mono` ; câbler `resume` et préparer les commandes `pause`/`cancel`/`retry-agent` selon disponibilité backend sans exposer de jargon technique « à réaligner » dans l'UI.

**Critères d'acceptation :**
- Étant donné une session `running` avec une phase `failed`, Quand la console s'actualise, Alors la carte en échec affiche le badge `ÉCHEC` (`critical` sur fond sombre + texte `#F8F8F8` + icône) sans interrompre la scrutation des autres agents.
- Et dès l'état `completed`, le polling s'arrête et le CTA « Voir les résultats » est mis en avant (`highlight` unique `#EFF35F` ou action primaire `#0B64DD`).

---

## Epic 14: Résultats Multi-Vues, Portes H2 H3, Rapports Scellés et Recette E2E

Objectif : Livrer l'exploration complète des résultats (3 onglets + corrélations), activer les portes humaines H2 et H3 sur les endpoints backend existants, raccorder l'historique et le téléchargement des rapports scellés, et certifier le tout par Playwright + audit WCAG 2.1 AA.

### Story 14.1: Exploration des résultats en trois onglets et tiroir d'inspection source

En tant que Enquêteur DFIR,
Je veux naviguer entre les onglets Chronologie, Corrélations & Artefacts et Hypothèses sur `/cases/:caseId/results` et inspecter chaque source brute dans un tiroir `Sheet`,
Afin de vérifier factuellement chaque observation et corrélation multi-sources.

**Modifications techniques :**
- Migrer `useTimeline`, `useResultsStatus` et `useSourceDetail` vers TanStack Query.
- Refondre `ResultsPage.tsx` avec Radix `Tabs` :
  - Onglet **Chronologie** : `GET /api/v1/cases/{case_id}/timeline` (blocs serveur de 100 `DP-01`, filtres `source_id`, `start_date`/`end_date` UTC).
  - Onglet **Corrélations & Artefacts** : `GET .../timeline/correlations` et `GET .../tool-executions`.
  - Onglet **Hypothèses** : `GET .../findings` en lecture seule (avant arbitrage H2).
- Refondre `SourceDetailDrawer.tsx` sur Radix `Sheet` (`GET .../observations/{id}`, troncature DP-04).

**Critères d'acceptation :**
- Étant donné l'enquêteur changeant d'onglet dans `/results`, Quand il revient sur Chronologie, Alors ses filtres et son numéro de bloc sont préservés.
- Et un clic sur une source ouvre le tiroir `Sheet` à droite sans quitter la page, affiche l'extrait brut en `JetBrains Mono` et applique la troncature DP-04 (500 lignes / 64 Ko) avec téléchargement direct.

### Story 14.2: Arbitrage qualitatif H2 actif et porte de confidentialité H3 Presidio

En tant que Analyste SOC ou RSSI,
Je veux valider ou rejeter chaque constat proposé par l'IA (porte H2) puis examiner la synthèse pseudonymisée avant d'autoriser ou refuser l'envoi vers un LLM externe (porte H3),
Afin de garantir l'exactitude des conclusions et la souveraineté des données sensibles.

**Modifications techniques :**
- Migrer `useReview` vers TanStack Query et supprimer le stub 501 de `reviewService.ts`.
- Câbler la revue unitaire sur `POST /api/v1/cases/{case_id}/findings/{finding_id}/review` (validation, rejet motivé Zod, ajustement optionnel sévérité/confiance) et la clôture sur `POST .../investigations/{run_id}/gates/h2`.
- Créer la section **Porte H3** connectée à `GET .../anonymized-preview` (affichage des entités caviardées par Presidio) et `POST .../gates/h3` (case à cocher de consentement explicite obligatoire pour l'envoi externe, ou option explicite de génération locale).
- Refondre `FindingCard.tsx` avec `AgentBadge` (`#48EFCF` pour la provenance IA) et `SeverityBadge` V1.

**Critères d'acceptation :**
- Étant donné un finding au statut `proposed`, Quand l'analyste le valide ou le rejette avec motif, Alors `POST .../findings/{id}/review` met à jour les compteurs H2 sans rechargement de page.
- Et tant que la case H3 « J'autorise l'envoi de cette synthèse pseudonymisée » n'est pas cochée, l'approbation externe est strictement désactivée, tandis que le refus vers le gabarit local reste accessible dès qu'au moins un finding est validé.

### Story 14.3: Historique des rapports scellés, aperçu et téléchargement vérifié SHA-256

En tant que Enquêteur DFIR ou RSSI,
Je veux consulter l'aperçu du rapport, parcourir l'historique complet des versions compilées et télécharger les livrables scellés avec leur empreinte SHA-256,
Afin de diffuser des rapports d'investigation opposables et intègres.

**Modifications techniques :**
- Migrer `useReport` vers TanStack Query (`apiClient` unique) et raccorder `reportService.ts` à `GET /api/v1/cases/{case_id}/reports` et `GET /api/v1/cases/{case_id}/reports/{report_id}/download` (header `X-Report-SHA256`, formats `markdown` / `json`, plus déclenchement compilation si endpoint ajouté côté serveur).
- Refondre `ReportPage.tsx`, `ReportPreview.tsx` et `ReportDownloadPanel.tsx` avec tableau d'historique des versions, sélection de version à prévisualiser, et lecteur documentaire confortable respectant la charte `--irix-*`.

**Critères d'acceptation :**
- Étant donné un dossier disposant de rapports validés, Quand `/report` s'ouvre, Alors l'historique liste chaque version (date UTC, format, SHA-256 en `JetBrains Mono` copiable) et permet le téléchargement direct des octets exacts (`DP-03`).
- Et les 5 états (en cours de génération si applicable, vide, erreur avec réessai, accès refusé 403, nominal) sont testés.

### Story 14.4: Configuration Playwright, audit WCAG 2.1 AA daltonisme et parcours E2E complet

En tant que Responsable Qualité / Tech Lead,
Je veux outiller les tests de bout en bout Playwright et certifier la conformité WCAG 2.1 AA (contrastes, daltonisme, clavier, `1280×720`) sur l'ensemble du parcours d'investigation,
Afin de valider la mise en production sans régression.

**Modifications techniques :**
- Installer `@playwright/test`, créer `frontend/playwright.config.ts` et le dossier `frontend/e2e/`.
- Écrire le scénario E2E complet en 10 étapes (Connexion → Enquêtes → Contexte → Preuves XHR → Lancement & Plan H1 → Console Agents → Résultats 3 onglets + Source → Revue H2 + H3 → Rapport & Téléchargement) ainsi que les scénarios d'erreur (401 refresh, 403 dossier, fichier refusé, DP-05).
- Exécuter une vérification de contraste WCAG 2.1 AA et de simulation daltonisme (notamment la distinction `color-agent` `#48EFCF` vs `color-success` `#7EB538` et `color-critical` `#DC4E41` vs `chart-3` `#EF5098`) et consigner les résultats.

**Critères d'acceptation :**
- Étant donné la suite complète (`npm run typecheck`, `npm run lint`, `npm test`, `npx playwright test`), Quand elle s'exécute à `1280×720` sur Chromium, Firefox et WebKit, Alors 100 % des tests passent sans défilement horizontal ni blocage clavier.

---

## Epic 15: Journal d'Audit Immuable du Dossier

Objectif : Exposer dans un sprint complémentaire la piste d'audit cryptographique du dossier (`GET /api/v1/cases/{case_id}/audit-trail`) aux rôles autorisés (`admin` et `investigator`), en levant l'exclusion temporaire `DP-02`.

### Story 15.1: Consultation paginée et filtrée de la piste d'audit immuable RBAC

En tant que Administrateur ou Enquêteur DFIR,
Je veux consulter le journal d'audit immuable d'un dossier depuis la navigation d'enquête avec vérification des empreintes et inspection des détails d'événements,
Afin de retracer de façon opposable toutes les actions et arbitrages humains effectués sur l'affaire.

**Modifications techniques :**
- Ajouter l'entrée conditionnelle « Journal d'audit » dans `CaseShellLayout` (visible pour les rôles `admin` et `investigator`) pointant vers `/cases/:caseId/audit`.
- Créer `frontend/src/features/audit/` (`auditService.ts`, `useAuditTrail.ts` sous TanStack Query, `AuditTable.tsx`, `AuditDetailDrawer.tsx` sur Radix `Sheet`) et `frontend/src/pages/AuditPage.tsx`.
- Consommer `GET /api/v1/cases/{case_id}/audit-trail` (pagination serveur `limit=100`, `offset`, `has_more`, tri chronologique UTC).
- Afficher `created_at` (`UtcTimestamp`), `action`, `actor_id`, `target_type`/`target_id`, `payload_hash` (`Sha256Hash`), et inspecter le JSON `details` en `JetBrains Mono` dans un tiroir `Sheet`.
- Ajouter tests unitaires, tests RBAC (403 pour `analyst` / `viewer`) et cas E2E Playwright dédié.

**Critères d'acceptation :**
- Étant donné un utilisateur `admin` ou `investigator` sur `/cases/:caseId/audit`, Quand les événements d'audit sont chargés, Alors ils s'affichent dans l'ordre chronologique avec `payload_hash` tronqué copiable et inspection des détails sans modification ni suppression possible.
- Étant donné un utilisateur `analyst` ou `viewer` accédant directement à `/cases/:caseId/audit`, Quand l'API répond HTTP 403, Alors `ForbiddenState` bloque l'écran sans exposer aucune trace d'audit.
- Et les 5 états (chargement, vide, erreur avec réessai, accès refusé 403, nominal) sont couverts par les tests Vitest.
