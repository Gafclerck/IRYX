---
title: 'Story 10.3 : Migration Design Tokens V1, typographies et déclinaisons du logo IRIX'
type: 'refactor'
created: '2026-11-28'
status: 'done'
baseline_commit: 'c9d4d36deedd3644f4815aad76d783a4ebaee6da'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/epic-10-context.md'
  - '{project-root}/sources-frontend/design/irix-design-tokens-v1.md'
  - '{project-root}/docs/frontend/16-refonte-design-system-et-ux-v1.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `frontend/src/styles/`, `tailwind.config.ts`, `index.html`, `public/favicon.svg` et `theme.test.ts` utilisent encore les 5 anciens tokens (`ink`/`deep`/`teal`/`cyan`/`mist`), `Inter Tight` sans chargement de polices, et n'intègrent aucune des 8 déclinaisons du logo IRIX.

**Approach:** Remplacer la palette obsolète par les tokens `--irix-*` de `irix-design-tokens-v1.md` (`v1.0.0`), charger `Plus Jakarta Sans`, `Nunito Sans` et `JetBrains Mono` via Google Fonts dans `index.html`, intégrer les 8 logos dans `frontend/src/assets/logos/` avec un `favicon.svg` dérivé du symbole officiel, et mettre à jour `theme.test.ts` et `components-color.test.ts`.

## Boundaries & Constraints

**Always:**
- Reprendre à l'identique les variables `--irix-*` et `@media (prefers-reduced-motion: reduce)` de `irix-design-tokens-v1.md` (§11).
- Garantir `color-scheme: dark`, `body` sur `var(--irix-color-bg-canvas)` (`#000000`), `box-shadow: none`, et `:focus-visible` `2px solid var(--irix-color-primary-text)` (`outline-offset: 2px`).
- Charger les 3 polices (`Plus Jakarta Sans`, `Nunito Sans`, `JetBrains Mono`) via Google Fonts `<link>` + `preconnect` dans `frontend/index.html` (zéro ajout npm ; repli `Arial` / `ui-monospace`).
- Conserver dans `tailwind.config.ts` uniquement des alias transitoires `@deprecated` (`ink`, `deep`, `teal`, `cyan`, `mist`) mappés sur `var(--irix-*)` jusqu'aux Épics 11–15, avec zéro ancienne valeur hex dans `tokens.json`, `tokens.ts`, `globals.css` et `theme.test.ts`.
- Interdire hex/`rgb()`/`hsl()` codés en dur et imports directs de tokens/palette dans `src/{components,features,pages,app}`.
- Copier les 8 PNG de `sources-frontend/logos/` dans `frontend/src/assets/logos/` et remplacer `frontend/public/favicon.svg` depuis `Symbole • Double mouvement.png`.

**Never:**
- Modifier `sources-frontend/`, `backend/`, `package.json`, ou les vues/composants métiers des Épics 11–15 (hors `index.html`).
- Conserver `#020C0C`, `#19595A`, `#019F9E`, `#01DBDC`, `#B7DFDF` ou les couleurs Tailwind génériques (`white`, `black`, `red`, `blue`, etc.).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Thème & motion | `:root` + `prefers-reduced-motion: reduce` | Variables `--irix-*` exactes ; `--irix-motion-*` à `0ms` | Vérifié par `theme.test.ts` |
| Focus clavier | `:focus-visible` sur contrôle interactif | `outline: 2px solid var(--irix-color-primary-text)`, décalage `2px` | Règle globale `@layer base` |
| Garde-fou couleurs | Scan `.tsx`/`.jsx` (`components`, `pages`, `features`, `app`) | Zéro hex/`rgb`/`hsl`, zéro import direct `tokens`/`palette` | Échec avec chemin et motif |
| Caractères FR/AO | `éàèùçœæÉÀÈÙÇŒÆ` et `ɛɔŋɲɓɗƴƐƆŊ` | Sous-ensembles Google Fonts (`latin`/`latin-ext`) configurés | Repli `Arial` / `ui-monospace` |

</frozen-after-approval>

## Code Map

- `sources-frontend/design/irix-design-tokens-v1.md` & `logos/` -- Référence scellée v1.0.0 et 8 PNG officiels (lecture seule).
- `docs/frontend/16-refonte-design-system-et-ux-v1.md` -- Rôles des 8 logos (§1.1).
- `frontend/src/styles/{globals.css,tokens.json,tokens.ts}` -- Variables `--irix-*`, `prefers-reduced-motion`, `:focus-visible` et miroir JSON/TS v1.0.0.
- `frontend/tailwind.config.ts` -- Couleurs V1 (`var(--irix-*)`), alias transitoires `@deprecated`, polices, échelles, `boxShadow: none`.
- `frontend/index.html` & `public/favicon.svg` -- Google Fonts (`Plus Jakarta Sans`, `Nunito Sans`, `JetBrains Mono`), `<body>` V1, SVG issu de `Symbole • Double mouvement.png`.
- `frontend/src/assets/logos/` -- 8 PNG normalisés + `index.ts` typé.
- `frontend/src/test/{theme.test.ts,components-color.test.ts}` -- Tests tokens `--irix-*`, polices, logos, focus et interdiction hex/ombres.

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/styles/globals.css` -- Définir `:root --irix-*`, `prefers-reduced-motion`, `body` (`bg-canvas`, `text-primary`, `font-body`) et `:focus-visible` (`2px`, `#508DFF`, offset `2px`).
- [x] `frontend/src/styles/tokens.json` & `tokens.ts` -- Remplacer les 5 anciens tokens par le jeu complet V1 v1.0.0.
- [x] `frontend/tailwind.config.ts` -- Mapper tokens V1 et alias transitoires `@deprecated` sur `var(--irix-*)`, polices (`display`/`body`/`sans`/`mono`), espacements/rayons et `boxShadow: none`.
- [x] `frontend/index.html` -- Ajouter `preconnect` + Google Fonts (`Plus Jakarta Sans`, `Nunito Sans`, `JetBrains Mono`) et mettre à jour `<body>` en classes V1.
- [x] `frontend/src/assets/logos/` & `public/favicon.svg` -- Copier les 8 PNG + `index.ts` et générer `favicon.svg` depuis `Symbole • Double mouvement.png`.
- [x] `frontend/src/test/theme.test.ts` & `components-color.test.ts` -- Valider tokens V1, Google Fonts/glyphes, 8 logos/favicon, `boxShadow: none`, focus et interdire hex/`rgb`/`hsl`/imports directs.
- [x] `_bmad-output/implementation-artifacts/sprint-status.yaml` -- Mettre à jour `10-3-migration-design-tokens-v1-typographies-et-déclinaisons-du-l`.

**Acceptance Criteria:**
- Given l'app montée, when une vue est rendue, then le fond utilise `--irix-color-bg-canvas` (`#000000`), aucune ombre portée n'est active et les composants n'utilisent que des tokens sémantiques.
- Given `npm test`, when `theme.test.ts` et `components-color.test.ts` s'exécutent, then les tokens `--irix-*`, Google Fonts, 8 logos, `favicon.svg` et l'absence de couleur en dur dans `src/{components,features,pages,app}` sont validés.
- Given un contrôle interactif focalisé au clavier, when `:focus-visible` s'applique, then l'anneau `2px` `--irix-color-primary-text` avec décalage `2px` est défini.

## Implementation Notes

- [frontend/src/styles/globals.css](../../frontend/src/styles/globals.css) : définition complète des variables `:root --irix-*` (§11 v1.0.0) et des canaux internes `--irix-rgb-*` pour les modificateurs d'opacité Tailwind, `@media (prefers-reduced-motion: reduce)` (remise à `0ms` des durées `--irix-motion-*` et `0.01ms` sur animations/transitions), `color-scheme: dark`, `body` sur `var(--irix-color-bg-canvas)` (`#000000`) et anneau `:focus-visible` (`2px solid var(--irix-color-primary-text)`, décalage `2px`).
- [frontend/src/styles/tokens.json](../../frontend/src/styles/tokens.json) et [frontend/src/styles/tokens.ts](../../frontend/src/styles/tokens.ts) : miroir complet V1 `1.0.0` (primitives, couleurs sémantiques/graphiques, polices, typographie, espacements, rayons, mouvement, élévation `none`), sans aucune ancienne valeur hexadécimale.
- [frontend/tailwind.config.ts](../../frontend/tailwind.config.ts) : mapping des couleurs sémantiques V1 et des alias transitoires `@deprecated` (`ink`, `deep`, `teal`, `cyan`, `mist`, dont `teal` aligné sur `--irix-color-text-secondary`) via `rgb(var(--irix-rgb-...) / <alpha-value>)`, neutralisation de `boxShadow` et `dropShadow` à `'none'`, configuration de `fontFamily` (`display`, `body`, `sans`, `mono`), `fontSize`, `spacing`, `borderRadius` et `transitionDuration` (`DEFAULT`, `fast`, `base`).
- [frontend/index.html](../../frontend/index.html) : ajout des liens `preconnect` et Google Fonts (`Plus Jakarta Sans`, `Nunito Sans` graisses `400;500;600;700`, `JetBrains Mono`) et mise à jour de `<body>` en `bg-canvas text-primary font-body min-h-screen antialiased`.
- [frontend/src/assets/logos/index.ts](../../frontend/src/assets/logos/index.ts) et [frontend/public/favicon.svg](../../frontend/public/favicon.svg) : copie normalisée des 8 PNG officiels depuis `sources-frontend/logos/`, export typé `IRIX_LOGOS` / `IRIX_LOGO_ASSETS` avec dimensions intrinsèques et libellés `alt` en français, et favicon SVG vectoriel issu de `Symbole • Double mouvement.png` (`viewBox="-1 -1 102 102"`, `#0B64DD`).
- [frontend/src/test/theme.test.ts](../../frontend/src/test/theme.test.ts) et [frontend/src/test/components-color.test.ts](../../frontend/src/test/components-color.test.ts) : compilation PostCSS/Tailwind réelle vérifiant `--irix-*`, `:focus-visible`, `prefers-reduced-motion` et modificateurs d'opacité (`bg-ink/80`, `bg-deep/40`, `text-mist/70`, `bg-canvas/80`), vérification des 8 logos/favicon, absence des anciens hex et interdiction des hex/fonctions CSS Color 4/imports de tokens dans `src/{components,pages,features,app}` (`.ts`, `.tsx`, `.jsx`).
- Report consigné dans [deferred-work.md](./deferred-work.md) : ajout des mots-clés CSS `transparent`, `current`, `inherit` dans `tailwind.config.ts` (préexistant, différé à la Story 10.5).

## Spec Change Log

## Review Triage Log

1. **[high — patch]** (`edge-case-hunter`, `verification-gap`, `blind-hunter`) `frontend/tailwind.config.ts:6-48` mappe les couleurs vers `var(--irix-*)` sans `<alpha-value>` ; Tailwind v3 omet alors les ~349 classes à opacité (`bg-deep/40`, `bg-ink/80`, `text-mist/70`, `bg-cyan/80`) dans `dist/assets/*.css` (0 occurrence compilée). Corriger via variables canaux `--irix-rgb-*` + `rgb(var(--irix-rgb-...) / <alpha-value>)`.
2. **[high — patch]** (`verification-gap`) `frontend/src/test/theme.test.ts:104-109, 176-249` inspecte `tailwindConfig` et `globals.css` par lecture texte sans compiler via PostCSS/Tailwind, laissant passer la perte des modificateurs d'opacité dans le CSS généré. Ajouter un test PostCSS+Tailwind dans `theme.test.ts`.
3. **[high — patch]** (`blind-hunter`) `frontend/tailwind.config.ts:42-43` mappe l'alias `@deprecated` `teal` sur `--irix-color-primary-fill` (`#0B64DD`) alors que 148 usages (`text-teal`, `placeholder-teal`) l'utilisent pour du texte secondaire sur fond sombre ; remapper sur `--irix-color-text-secondary` (`#A7A9AC`).
4. **[medium — patch]** (`blind-hunter`) `frontend/index.html:9-12` omet la graisse `500` de `Nunito Sans` (`font-medium` utilisé 41 fois dans `src/`). Ajouter `500` à l'URL Google Fonts et le vérifier dans `theme.test.ts`.
5. **[medium — patch]** (`blind-hunter`) `frontend/src/styles/globals.css:82-87` et `tailwind.config.ts:91-94` ne réinitialisent pas `transitionDuration.DEFAULT` (`150ms`) ni les animations (`animate-pulse` / `animate-spin`) sous `prefers-reduced-motion: reduce`. Ajouter `DEFAULT` et la règle `@media (prefers-reduced-motion: reduce)` sur `*, *::before, *::after`.
6. **[low — patch]** (`blind-hunter`, `edge-case-hunter`) `frontend/public/favicon.svg:1-7` atteint `y = -0.64` dans `viewBox="0 0 100 100"` (rognage des pointes) et `tailwind.config.ts` laisse `dropShadow` actif : ajuster `viewBox="-1 -1 102 102"` et neutraliser `dropShadow` (`none`).
7. **[low — patch]** (`blind-hunter`) `frontend/src/assets/logos/index.ts:1-108` omet `width`/`height` intrinsèques et utilise des `alt` avec noms de teintes anglais (`Cloud`, `Periwinkle`) : ajouter `width`/`height` et des `alt` français simples.
8. **[medium — patch]** (`edge-case-hunter`, `blind-hunter`) `frontend/src/test/components-color.test.ts` ignore les fichiers `.ts` sous `src/{components,pages,features,app}`, les fonctions Color 4 (`hwb`/`lab`/`lch`/`oklab`/`oklch`/`color(`) et les imports multi-lignes (tout en risquant un faux positif sur `token` d'auth) ; `theme.test.ts` omet `tokens.fonts`, `tokens.typography`, `extend.fontSize` et l'absence d'anciens hex dans `globals.css`/`index.html`/`favicon.svg`.
9. **[low — defer]** (`blind-hunter`) `frontend/tailwind.config.ts` omet les mots-clés CSS `transparent`, `current`, `inherit` (affectant `EvidenceTable.tsx:482` `fill-current`) ; écart préexistant déjà présent dans `tailwind.config.ts` initial, différé à la Story 10.5 (primitives Radix/shadcn).
10. **[false — rejeté]** (`edge-case-hunter`, `blind-hunter`) Vérification des glyphes `ɛɔŋɲɓɗƴƐƆŊ` sous jsdom (`theme.test.ts:268-274`) : jsdom ne charge ni ne rastérise les polices distantes, Google Fonts CSS2 sert automatiquement tous les sous-ensembles disponibles, et la matrice prévoit explicitement le repli `Arial`/`ui-monospace` (l'audit rendu réel relève de Playwright en Story 14.4).
11. **[false — rejeté]** (`blind-hunter`) `extend.fontSize` dans `tailwind.config.ts` ne lie pas `fontFamily` : Tailwind CSS v3 ne supporte pas `fontFamily` dans les tuples `theme.fontSize` (`[fontSize, { lineHeight, letterSpacing, fontWeight }]` uniquement).
12. **[false — rejeté]** (`blind-hunter`) `:focus-visible` dans `@layer base` supplanté par `focus:outline-none` : forcer `!important` sur `:focus-visible` doublerait les anneaux de focus sur les 40+ boutons utilisant volontairement `focus:outline-none focus:ring-2` ; les 3 boutons historiques sans `focus:ring-*` sont préexistants (Épics 11–12).
13. **[false — rejeté]** (`blind-hunter`) Contraste dark-mode et repli PNG de `favicon.svg` : `16-refonte-design-system-et-ux-v1.md` §1.1 et `frontend-redesign-architecture.md` §2 prescrivent uniquement `frontend/public/favicon.svg` issu de `Symbole • Double mouvement.png` (`#0B64DD`).
14. **[false — rejeté]** (`blind-hunter`) Import statique des 8 PNG dans `assets/logos/index.ts` (~768 Ko) : Vite émet des URL hachées statiques à la demande de rendu `<img>` et la spec requiert le module typé `index.ts` pour les 8 déclinaisons.
15. **[false — rejeté]** (`blind-hunter`) Sections `Implementation Notes` et `Verification` vides dans `spec-10-3-...md` en `in-review` : ces sections sont remplies en `step-05` après clôture de la revue, et les constats dont le correctif modifie la spec courante sont rejetés.

## Verification

**Commands:**
- `cd frontend && npm run typecheck` -- exit 0 (`0` erreur)
- `cd frontend && npm run lint` -- exit 0 (`0` erreur, `1` avertissement préexistant dans `src/features/evidence/hooks/useEvidence.ts:258`)
- `cd frontend && npm run format` -- exit 0 (`All matched files use Prettier code style!`)
- `cd frontend && npm run build` -- exit 0 (`dist/assets/index-8Ax1T0RS.css` `27.68 kB`)
- `cd frontend && npm test` -- exit 0 (`29 passed (29)`, `251 passed (251)`)
