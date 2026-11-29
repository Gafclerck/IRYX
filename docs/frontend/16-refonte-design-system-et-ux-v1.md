# 16 - Référentiel de Refonte Frontend V1 : Design System, UX/UI et Alignement Contrat

**Version** : 1.0.0  
**Date** : 2026-11-28  
**Statut** : Validé pour exécution (Épics BMAD 10 à 15)  
**Remplace / Étend** : `docs/frontend/13-conventions-frontend.md` (charte 5 couleurs) et l'exclusion `DP-02` sur le journal d'audit (traitée en Épic 15).

---

## 1. Nouveau Design System de référence (`irix-design-tokens-v1.md`)

La charte stricte initiale à 5 couleurs (`ink #020C0C`, `deep #19595A`, `teal #019F9E`, `cyan #01DBDC`, `mist #B7DFDF`) est **remplacée** par le système scellé dans `sources-frontend/design/irix-design-tokens-v1.md` (v1.0.0) :

- **Surfaces et hiérarchie (zéro ombre portée)** :
  - `--irix-color-bg-canvas` (`#000000`) : fond de page.
  - `--irix-color-bg-surface` (`#1C1E23`) : cartes, panneaux, barre latérale, champs.
  - `--irix-color-bg-raised` (`#343741`) : survols, éléments surélevés, séparateurs (`--irix-color-border-subtle`).
  - `--irix-color-border-control` (`#A7A9AC`) : bordure des champs et contrôles interactifs.
- **Textes et accent principal** :
  - `--irix-color-text-primary` (`#F8F8F8`) et `--irix-color-text-secondary` (`#A7A9AC`).
  - `--irix-color-primary-fill` (`#0B64DD`, hover `#2374E0`, pressed `#0A5AC7`, texte `#FFFFFF`), `--irix-color-primary-text` (`#508DFF`, liens, actif, anneau focus `2px` + décalage `2px`).
- **Rôles et états** :
  - `--irix-color-agent` (`#48EFCF`) : **strictement réservé** aux éléments produits ou pilotés par un **agent IA** (jamais pour une action humaine).
  - `--irix-color-highlight` (`#EFF35F`) : surbrillance rare (maximum 1 élément par vue).
  - `--irix-color-critical` (`#DC4E41`) : menace avérée / gravité critique uniquement (jamais en texte courant sur `bg-surface` ou `bg-raised`, toujours sur fond sombre avec libellé `#F8F8F8`, texte large ou icône).
  - `--irix-color-warning` (`#F9B110`) : avertissement / validation humaine requise.
  - `--irix-color-success` (`#7EB538`) : contrôle validé (provisoire, réserve `R1` — toujours doublé d'une icône et d'un libellé distincts pour le daltonisme avec `color-agent`).
- **Typographies** : `Plus Jakarta Sans` (`display`), `Nunito Sans` (`body`), `JetBrains Mono` (`mono` obligatoire pour hashes SHA-256, UUID, IP, logs, horodatages UTC).
- **Iconographie** : `lucide-react`, trait fin `1.5px` (`16 / 20 / 24 px`). Éviter les icônes génériques de bouclier et de cadenas (`R-I3`). Aucun état par la couleur seule (`P4`).

### 1.1 Utilisation des 8 déclinaisons du logo IRIX (`sources-frontend/`)

| Asset | Usage cible |
|---|---|
| `IRYX • Signature petits formats-3.png` (*Cloud*) | En-tête de la sidebar globale étendue sur fond `#1C1E23` / `#000000`. |
| `IRYX • Signature petits formats.png` (*Periwinkle*) | Écran `/login` et écrans d'accueil sur fond sombre. |
| `IRYX • Signature petits formats-1.png` (*Science Blue*) | En-tête de documents / rapports sur surface claire uniquement. |
| `IRYX • Signature petits formats-2.png` (*Storm*) | Pieds de page, mentions institutionnelles discrètes. |
| `Symbole • Double mouvement-1.png` (*Periwinkle*) | Sidebar repliée (mode compact 64 px) et `LoadingFallback`. |
| `Symbole • Double mouvement.png` (*Science Blue*) | Favicon navigateur et icône applicative sur fond clair. |
| `Symbole • Double mouvement-2.png` (*Storm*) | États vides neutres. |
| `Symbole • Double mouvement-3.png` (*Cloud*) | Monochrome clair (à détourer en SVG/PNG transparent). |

---

## 2. Nouvelle architecture UX/UI et navigation

- **`AppShellLayout`** : enveloppe toutes les routes authentifiées avec une **sidebar globale persistante collapsible** (248 px ↔ 64 px), sélecteur d'organisation active (`GET /api/v1/organizations`), profil utilisateur, déconnexion et `Toaster` global.
- **`CaseShellLayout`** : route parent imbriquée `/cases/:caseId/*` centralisant `useCaseDetail`, contrôle `isReadOnly`, gestion 403/404/5xx et affichage dynamique de la progression sur **6 jalons + Audit (Épic 15)** :
  1. Contexte & Vue d'ensemble (`/cases/:caseId`)
  2. Preuves & Scellement (`/cases/:caseId/evidence`, tiroir `/evidence/:evidenceId`)
  3. Planification Porte H1 (`/cases/:caseId/plan`)
  4. Orchestration Agents (`/cases/:caseId/run`)
  5. Résultats & Corrélations (`/cases/:caseId/results` — 3 onglets : Chronologie, Corrélations & Artefacts, Hypothèses)
  6. Revue H2/H3 (`/cases/:caseId/review`) & Rapports scellés (`/cases/:caseId/report`)
  7. *(Épic 15)* Piste d'audit immuable (`/cases/:caseId/audit`, RBAC `admin` / `investigator`)

---

## 3. Invariants préservés et centralisation technique

1. **Sécurité ADR-0011 inchangée** : Access token Bearer en mémoire vive volatile uniquement, zéro stockage dans `localStorage` ou `sessionStorage`, refresh token en cookie `httpOnly`.
2. **Centralisation TanStack Query (D-31)** : 100 % des requêtes et pollings (`ADR-0008` / `DP-05`) passent par le client unique `src/api/client.ts`, un registre `queryKeys` centralisé et un helper commun `usePollingQuery`.
3. **Primitives UI accessibles (D-36)** : Adoption de Radix UI (`shadcn/ui` dans `src/components/ui/`) pour modales, tiroirs, onglets, sélecteurs et notifications.
4. **Source OpenAPI unique (D-33)** : `docs/contrat/openapi.json` régénéré depuis `backend/src/iryx/main.py` ; les endpoints backend en cours d'ajout sont documentés et couverts par MSW jusqu'à leur livraison.
