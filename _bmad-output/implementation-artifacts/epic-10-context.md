# Epic 10 Context: Socle Design System V1, Contrat OpenAPI et TanStack Query

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Assainir la base technique et poser le socle visuel et architectural de la refonte V1 avant toute refonte d'écran : remettre à 100 % au vert la suite de tests existante (encodage UTF-8 et assertions), synchroniser le contrat OpenAPI et les types TypeScript générés avec l'API FastAPI réelle, déployer le Design System V1 (`--irix-*`, typographies et déclinaisons du logo IRIX), centraliser les requêtes et le polling HTTP sous TanStack Query avec un client unique, et livrer les primitives UI accessibles Radix/shadcn ainsi que les composants transverses d'état et de domaine.

## Stories

- Story 10.1: Assainissement de la baseline tests et encodage UTF-8
- Story 10.2: Régénération du contrat OpenAPI réel et des types TypeScript
- Story 10.3: Migration Design Tokens V1, typographies et déclinaisons du logo IRIX
- Story 10.4: Centralisation TanStack Query, registre de clés et scrutation ADR-0008 DP-05
- Story 10.5: Primitives UI Radix shadcn et composants d'états transverses unifiés

## Requirements & Constraints

- **Baseline verte et non-régression** : `npm test`, `npm run typecheck` et `npm run lint` doivent passer à 100 % sans erreur ni avertissement bloquant ; les tests de sécurité existants et la couverture des 5 états d'interface (chargement, vide, erreur, accès refusé, nominal) doivent rester intégralement validés.
- **Contrat OpenAPI réel** : le schéma exporté depuis le backend FastAPI (sans modifier le code backend) et les types générés doivent couvrir les endpoints déjà livrés (`/timeline`, `/timeline/correlations`, `/tool-executions`, `/findings/{id}/review`, `/gates/h2`, `/gates/h3`, `/anonymized-preview`, `/reports`, `/reports/{id}/download`, `/audit-trail`), tandis que les types cibles de routes backend encore en attente restent isolés et documentés pour préserver la compilation stricte.
- **Sécurité de session** : le jeton d'accès Bearer est détenu exclusivement en mémoire vive volatile (avec cookie de rafraîchissement `httpOnly`, `Secure`, `SameSite=Strict`) ; toute écriture de jeton ou de donnée métier dans `localStorage` ou `sessionStorage` est strictement interdite.
- **Conformité Design System V1** : thème sombre unique sur fond `#000000`, zéro ombre portée, et interdiction de toute couleur hexadécimale codée en dur dans `src/components`, `src/features` et `src/pages` (lecture exclusive des tokens CSS `--irix-*`).
- **Accessibilité WCAG 2.1 AA et contrastes** :
  - Navigation intégrale au clavier (Tabulation, Entrée/Espace, `Échap` avec piégeage et restauration du focus dans les modales/tiroirs) et anneau de focus `2px` `--irix-color-primary-text` (`#508DFF`) avec décalage `2px`.
  - Respect de la matrice de contraste : ne pas utiliser `primary-text` (`#508DFF`) en texte courant sur `bg-raised`, ni `critical` (`#DC4E41`) en texte courant sur `bg-surface` ou `bg-raised` (utiliser un fond sombre avec libellé `#F8F8F8`, du texte large/gras ou une icône).
  - Aucun état transmis par la couleur seule : double signalement systématique icône + libellé en majuscules, en distinguant visuellement `color-agent` (`#48EFCF`) de `color-success` (`#7EB538`) et `color-critical` (`#DC4E41`) de `chart-3` (`#EF5098`) pour les utilisateurs daltoniens.
  - Prise en charge de `prefers-reduced-motion` pour désactiver les animations non essentielles.
- **Langue, polices et résolution** : interface exclusivement en français ; validation de l'affichage des accents français et des caractères utilisés dans les noms propres d'Afrique de l'Ouest ; poste cible minimum `1280×720` sans défilement horizontal.

## Technical Decisions

- **Variables CSS et échelle visuelle (`--irix-*`)** : synchronisation des tokens sémantiques dans `globals.css`, `tokens.json`, `tokens.ts` et `tailwind.config.ts` (`bg-canvas` `#000000`, `bg-surface` `#1C1E23`, `bg-raised` `#343741`, `text-primary` `#F8F8F8`, `text-secondary` `#A7A9AC`, `border-subtle` `#343741`, `border-control` `#A7A9AC`, `primary-fill` `#0B64DD` / hover `#2374E0` / pressed `#0A5AC7`, `primary-text` `#508DFF`, `agent` `#48EFCF`, `highlight` `#EFF35F`, `critical` `#DC4E41`, `warning` `#F9B110`, `success` `#7EB538`, `chart-1..5`, espacements base 4 px, rayons 4/6/8 px, durées `120ms`/`200ms`).
- **Typographies et assets** : `Plus Jakarta Sans` pour les titres (`display`), `Nunito Sans` pour le corps et l'interface (`body`), et `JetBrains Mono` (`mono`) obligatoire pour les données techniques (empreintes SHA-256, UUID, adresses IP, journaux, horodatages UTC) afin d'éviter toute confusion de caractères. Intégration des 8 déclinaisons officielles du logo IRIX et remplacement du favicon.
- **Client HTTP unique et registre TanStack Query** : suppression de tout client HTTP parallèle (notamment `reportClient`) pour centraliser tous les appels sur `apiClient` ; aucun magasin global métier persistant (Redux/Zustand) pour l'état serveur ; registre unique `queryKeys` structuré par domaine (`organizations`, `cases`, `evidence`, `plan`, `run`, `results`, `review`, `report`, `audit`).
- **Polling REST unifié** : aucun WebSocket ni SSE ; helper partagé `usePollingQuery` calé sur l'en-tête HTTP `Retry-After` (3 s par défaut sur HTTP 202), avec arrêt automatique dès l'atteinte d'un statut terminal, sur réponse 401/403 ou au démontage, recul exponentiel plafonné sur erreurs de transport et passage en état de rupture réseau prolongée avec action manuelle « Réessayer la connexion » (`retryConnection`) après erreurs réseau consécutives.
- **Primitives UI et atomes métier** : composants de base accessibles basés sur `@radix-ui/react-*` (`Dialog`, `Sheet`, `Tabs`, `Select`, `Tooltip`, `Toast`) dans `src/components/ui/`, composant unifié `StateView` (`EmptyState`, `ErrorState`, `ForbiddenState`, `NetworkCutoffState`, `LoadingSkeleton`) et atomes réutilisables (`AgentBadge`, `SeverityBadge`, `Sha256Hash` avec copie en un clic, `UtcTimestamp`, `HumanGateBanner`).

## UX & Interaction Patterns

- **Distinction stricte IA / Humain** : la couleur `--irix-color-agent` (`#48EFCF`) et l'icône d'agent dédiée marquent exclusivement ce qui émane d'un agent IA (jamais une action humaine) ; `--irix-color-warning` (`#F9B110`) signale une validation humaine requise ; `--irix-color-highlight` (`#EFF35F`) reste limité à au plus un élément mis en avant par vue.
- **Iconographie et élévation** : icônes trait fin `1.5px` (`lucide-react`, `16/20/24 px`) en bannissant les icônes génériques de bouclier et de cadenas ; hiérarchie visuelle rendue par paliers de surface (`canvas` → `surface` → `raised`) et bordures (`border-control` sur champs interactifs) sans ombres portées.
- **Ton éditorial et résilience** : libellés factuels, courts et orientés action, sans vocabulaire anxiogène, respectant la terminologie figée (*agent*, *preuve*, *source*, *hypothèse*) ; tout statut API non répertorié doit s'afficher proprement (« État inconnu (code) ») sans provoquer de plantage de l'arbre React.

## Cross-Story Dependencies

- **Story 10.1** conditionne l'ensemble de l'épic en établissant une base de non-régression 100 % verte avant les migrations de types, de thème et d'architecture Query.
- **Story 10.2** fournit le contrat OpenAPI et `schema.ts` nécessaires à la centralisation des requêtes et du client unique dans **Story 10.4**.
- **Story 10.3** définit les variables `--irix-*`, les polices et les garde-fous de test couleur dont dépendent les primitives UI et atomes de **Story 10.5**.
- L'ensemble de **l'Épic 10** constitue le socle technique et visuel requis pour démarrer les **Épics 11 à 15** (layouts imbriqués, pilotage des dossiers, preuves, plan H1, console des agents, résultats, revue H2/H3, rapports et audit).
