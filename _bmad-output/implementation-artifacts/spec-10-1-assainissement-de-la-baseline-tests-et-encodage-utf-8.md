---
title: 'Story 10.1 : Assainissement de la baseline tests et encodage UTF-8'
type: 'bugfix'
created: '2026-11-28'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Sur les 29 fichiers de tests Vitest existants (244 tests), 8 fichiers (12 tests) échouent parce que 215 lignes de `frontend/src/test/mocks/handlers.ts` contiennent des chaînes UTF-8 doublement encodées (mojibake CP1252/UTF-8, ex. `piÃ¨ce`, `dÃ©jÃ `, `lâ€™`), mélangées à des lignes UTF-8 déjà valides.

**Approach:** Corriger de manière sélective et déterministe uniquement les chaînes doublement encodées dans `frontend/src/test/mocks/handlers.ts` afin de restaurer un encodage UTF-8 propre sans altérer les lignes déjà valides ni modifier les fichiers de tests ou le code applicatif, puis vérifier que les 244 tests, le typage strict et le lint passent à 100 %.

</frozen-after-approval>

## Implementation Notes

- Fichier modifié : `frontend/src/test/mocks/handlers.ts` (219 lignes réellement converties au total — contre une estimation initiale de 215 lignes dans l'intent gelé, l'écart provenant de 4 lignes additionnelles avec séquences mixtes/ponctuation et des 31 lignes où le `à` doublement encodé avait eu son espace insécable `0xA0` normalisé en espace ASCII — converties sélectivement en UTF-8 propre, puis formatées via `npx prettier --write src/test/mocks/handlers.ts`).
- Aucun fichier de test ni code applicatif modifié.
- Vérifications finales post-correction (`cd frontend`) :
  - `npm run format` (`prettier --check .`) : exit 0 (« All matched files use Prettier code style! »)
  - `npm run typecheck` (`tsc --noEmit`) : exit 0
  - `npm run lint` (`eslint .`) : exit 0 (0 erreur, 1 avertissement préexistant dans `src/features/evidence/hooks/useEvidence.ts:258`)
  - `npm test` (`vitest run`) : exit 0 — `Test Files 29 passed (29)`, `Tests 244 passed (244)`

## Review Triage Log

Revue `blind-hunter` exécutée avant finalisation (10 constats triés) :

1. **[Corrigé — medium]** `npm run format` (`prettier --check .`) échouait sur `frontend/src/test/mocks/handlers.ts` (L739-740, L1090-1093) : formaté avec Prettier puis toutes les vérifications (`format`, `typecheck`, `lint`, `vitest run`) re-exécutées avec succès.
2. **[Corrigé — low]** Écart de comptage `215` (bloc `<frozen-after-approval>`) vs `219` lignes modifiées et absence de résultats CLI dans la spec : bloc gelé préservé intact et explication/résultats consignés dans `## Implementation Notes`.
3. **[Rejeté — false/low]** Statut encore `in-progress` lors de la revue et `story_location` obsolète dans `sprint-status.yaml` : `in-progress` attendu avant finalisation (passe à `done`/`review`), et `story_location` est un champ préexistant non utilisé par le workflow.
4. **[Rejeté — low]** Absence de `.gitattributes`/`.editorconfig` (avertissement CRLF Windows) : configuration dépôt préexistante hors périmètre de la story 10.1.
5. **[Différé — medium]** Encodages BOM préexistants hors périmètre (`docs/frontend/tokens/iryx-design-tokens.json` en UTF-16LE BOM `fffe7b00` ; `frontend/src/app/router.tsx` `efbbbf69` et fichiers `frontend/src/` avec BOM UTF-8) : enregistré dans `_bmad-output/implementation-artifacts/deferred-work.md`.
6. **[Rejeté — low]** Absence de garde/test automatisé anti-mojibake ou anti-BOM : amélioration future hors périmètre du correctif ponctuel 10.1.
7. **[Rejeté — false/low]** Apostrophes françaises manquantes (`d impression`, `d un compte`, etc.), espace L1608 et apostrophes mixtes `’`/`'` dans `handlers.ts` : libellés préexistants conservés volontairement pour éviter de casser des assertions de tests existantes.
8. **[Différé — medium]** Bug préexistant de copie superficielle dans `resetMockCases` (`handlers.ts:309-317`) avec mutations in-place (`PATCH .../status` L2124-2125, `PATCH /cases/:caseId` L2232-2236) : enregistré dans `_bmad-output/implementation-artifacts/deferred-work.md`.
9. **[Rejeté — low]** Avertissements préexistants (`--localstorage-file`, React `act(...)`, ESLint `exhaustive-deps` dans `useEvidence.ts:258`) : préexistants (`useEvidence.ts` déjà ciblé par la Story 13.1).
10. **[Rejeté — low]** Absence de script combiné et comportement de `npm test -- --run` avec `"test": "vitest run"` : choix existant de `package.json` pour exécution non-interactive.
