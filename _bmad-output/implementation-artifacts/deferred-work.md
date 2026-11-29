
- source_spec: `_bmad-output/implementation-artifacts/spec-4-3-analyseur-de-journaux-d-evenements-windows-evtx-python-evtx.md`
  summary: Ajouter une fixture EVTX binaire réelle (Security.evtx avec enregistrements 4624/4625) pour tester le parsing de bout en bout sans mock de python-evtx.
  evidence: Tous les tests d'extraction d'enregistrements mockent Evtx.Evtx ; seul le fichier vide exerce la vraie bibliothèque, donc les écarts entre mock et vrais objets Record ne seraient pas détectés.

- source_spec: `_bmad-output/implementation-artifacts/spec-4-5-analyseur-d-artefacts-d-execution-windows-prefetch-dissect.md`
  summary: Ajouter une fixture Prefetch binaire compressée MAM réelle pour tester la décompression de bout en bout sans mock de dissect.util.lzxpress_huffman.
  evidence: Les tests unitaires actuels mockent lzxpress_huffman.decompress pour simuler des données SCCA valides; intégrer un fichier .pf Windows 10 réel exercera le décodage LZ-Xpress natif en conditions réelles.

- source_spec: `_bmad-output/implementation-artifacts/spec-8-4-endpoints-de-consultation-et-telechargement-des-rapports-scelles.md`
  summary: Revenir sur le changement `fastapi` → `fastapi[standard]` et le churn de `uv.lock` une fois la story 8.4 terminée, si ces dépendances ne sont plus nécessaires.
  evidence: Modifications présentes dans l’arbre avant l’implémentation de la story et explicitement conservées à la demande de l’utilisateur ; elles ne sont pas causées par cette story et ne doivent pas être annulées ici.

- source_spec: `_bmad-output/implementation-artifacts/spec-9-1-dockerfile-multi-etapes-et-docker-compose-mono-serveur.md`
  summary: Refuser en production les valeurs placeholders de SECRET_KEY et POSTGRES_PASSWORD copiées depuis .env.example.
  evidence: Comportement préexistant de core/config.py (seul JWT_SECRET_KEY est gardé en production) ; le correctif exigerait de modifier backend/src, interdit par le bloc gelé de la story 9.1.

- source_spec: `_bmad-output/implementation-artifacts/spec-9-1-dockerfile-multi-etapes-et-docker-compose-mono-serveur.md`
  summary: Documenter la procédure de recréation de postgres_data lorsque POSTGRES_USER/POSTGRES_PASSWORD/POSTGRES_DB changent après l'initialisation du volume.
  evidence: L'image PostgreSQL officielle n'applique ces variables qu'à un volume vide ; l'API tente alors de se connecter avec des identifiants inconnus. Comportement préexistant de l'image, non causé par la story 9.1.

- source_spec: `_bmad-output/implementation-artifacts/spec-9-1-dockerfile-multi-etapes-et-docker-compose-mono-serveur.md`
  summary: Borner alembic upgrade head dans l'entrypoint API pour eviter un blocage indefini sur un verrou de migration.
  evidence: Un verrou database peut bloquer la migration sans jamais la faire échouer ; la matrice gelée couvre l'échec de migration mais pas ce blocage, et ajouter `timeout` + `MIGRATION_TIMEOUT_SECONDS` crée une surface nouvelle non démontrée dans cette exécution.

- source_spec: _bmad-output/implementation-artifacts/spec-9-2-durcissement-securite-conteneur-traitement-isolation-reseau.md
  summary: Fournir une migration ou une procédure pour rendre les preuves scellées de l'ancien volume evidence_data visibles après le passage au montage séparé brut :ro / staging.
  evidence: Le déplacement de evidence_data vers /data/evidence/raw:ro rend invisibles les fichiers /data/evidence/staging/<id>.bin déjà scellés ; aucun test ni helper d'upgrade ne couvre ce cas et le montage :ro interdit la réparation in place. Limite déjà consignée comme connue, sans volume préexistant observé.

- source_spec: `_bmad-output/implementation-artifacts/spec-9-3-script-peuplement-demonstration-seed-data-incident-windows.md`
  summary: Ajouter unicité DB `Organization.name`, `Case(organization_id, title)`, `Evidence(case_id, original_name)` et verrouillage/transaction pour rendre le seed concurrent-safe.
  evidence: `_ensure_organization`/`_ensure_case`/`_ensure_evidence` sont check-then-insert sans `INSERT … ON CONFLICT`, advisory lock, ni contraintes `UNIQUE` sur ces tables ; deux exécutions concurrentes ou des doublons préexistants peuvent créer des doublons métier. Correctif hors `backend/src/iryx/scripts/**`.


- source_spec: `_bmad-output/implementation-artifacts/spec-10-1-assainissement-de-la-baseline-tests-et-encodage-utf-8.md`
  summary: Normaliser en UTF-8 sans BOM les fichiers préexistants encodés en UTF-16LE ou avec BOM UTF-8 (`docs/frontend/tokens/iryx-design-tokens.json`, `frontend/src/app/router.tsx` et fichiers associés).
  evidence: `docs/frontend/tokens/iryx-design-tokens.json` débute par `fffe7b00` (UTF-16LE avec BOM) et `frontend/src/app/router.tsx` débute par `efbbbf69` (BOM UTF-8) ; anomalies préexistantes hors périmètre `handlers.ts` de la story 10.1.

- source_spec: `_bmad-output/implementation-artifacts/spec-10-1-assainissement-de-la-baseline-tests-et-encodage-utf-8.md`
  summary: Effectuer une copie profonde dans `resetMockCases` (`frontend/src/test/mocks/handlers.ts`) afin d'éviter la fuite de mutations en place entre tests.
  evidence: `INITIAL_MOCK_CASES` (`handlers.ts:309`) est une copie superficielle (`[...MOCK_CASES]`) alors que `PATCH .../status` (`handlers.ts:2124-2125`) et `PATCH /cases/:caseId` (`handlers.ts:2232-2236`) mutent les propriétés des objets en place ; bug préexistant non causé par la story 10.1.


- source_spec: `_bmad-output/implementation-artifacts/spec-10-2-regeneration-du-contrat-openapi-reel-et-des-types-typescript.md`
  summary: Réaligner `frontend/src/features/review/` (`types.ts`, `reviewService.ts`, `handlers.ts` et tests F4.8) sur les routes réelles `/findings/{finding_id}/review` et `/gates/h2` exposées dans `schema.ts`.
  evidence: `review/types.ts` et `reviewService.ts` conservent l'état simulé `à réaligner (E6)` testé par `review-f4-8.test.tsx:83` alors que les routes H2 sont désormais présentes dans `openapi.json` et `schema.ts` ; migration prévue en Stories 10.4 / 14.2.

- source_spec: `_bmad-output/implementation-artifacts/spec-10-2-regeneration-du-contrat-openapi-reel-et-des-types-typescript.md`
  summary: Remplacer `ReportPaths`, `ReportFormat` manuel et `reportClient` dans `frontend/src/features/report/` par `apiClient` et les schémas `ReportOut` / `ReportListResponse` de `schema.ts`.
  evidence: `report/types.ts` et `reportService.ts` affirment encore l'absence de routes de rapport alors que `/reports`, `/reports/{report_id}/download` et `ReportFormat` sont désormais dans `openapi.json` et `schema.ts` ; migration prévue en Stories 10.4 / 14.3.

- source_spec: `_bmad-output/implementation-artifacts/spec-10-2-regeneration-du-contrat-openapi-reel-et-des-types-typescript.md`
  summary: Remplacer les types manuels dupliqués dans `frontend/src/api/cases-types.ts` et `frontend/src/features/evidence/types.ts` par des alias dérivés de `schema.ts` (en isolant uniquement les champs hors contrat).
  evidence: `cases-types.ts` (`CaseStatus`, `CaseItem`, `CaseListResponse`, `UpdateCaseStatusPayload`) et `evidence/types.ts` (`IngestionStatus`, `EvidenceRead`, `EvidenceListResponse`, `EvidenceIngestionStatusResponse`) redéclarent manuellement des schémas déjà générés dans `schema.ts`.

- source_spec: `_bmad-output/implementation-artifacts/spec-10-2-regeneration-du-contrat-openapi-reel-et-des-types-typescript.md`
  summary: Typer `case_id`/`report_id` en UUID et `format` query avec `ReportFormat` dans `backend/src/iryx/reporting/router.py` afin de produire un contrat OpenAPI strict.
  evidence: `backend/src/iryx/reporting/router.py:49,53-56,114-115` utilise `str` et `str | None`, générant `string | null` sans contrainte UUID ni enum dans `docs/contrat/openapi.json` et `schema.ts` ; backend intouchable en Story 10.2.

- source_spec: `_bmad-output/implementation-artifacts/spec-10-2-regeneration-du-contrat-openapi-reel-et-des-types-typescript.md`
  summary: Corriger le schéma `200` `application/json` sur `/reports/{report_id}/download` et déclarer les réponses `401`/`403`/`404` dans `backend/src/iryx/reporting/router.py` et `audit/router.py`.
  evidence: `reporting/router.py:97-111` déclare `"application/json": {"schema": {"type": "string"}}` et omet `401`/`403`/`404` (idem `audit/router.py`) ; lors de la consommation future via `openapi-fetch` (Story 14.3), prévoir `parseAs: 'text'` ou ajuster le routeur backend.

- source_spec: `_bmad-output/implementation-artifacts/spec-10-2-regeneration-du-contrat-openapi-reel-et-des-types-typescript.md`
  summary: Supprimer les casts `as unknown as` superflus sur les routes déjà typées dans `frontend/src/api/cases.ts` (ex. `updateCaseStatus` à la ligne 387).
  evidence: `cases.ts:387` contourne `apiClient.PATCH` avec `as unknown as` alors que `PATCH /api/v1/cases/{case_id}/status` est typé dans `schema.ts` (code préexistant F2.2, nettoyage prévu avec Story 10.4 / Épic 12).


- source_spec: `_bmad-output/implementation-artifacts/spec-10-3-migration-design-tokens-v1-typographies-et-declinaisons-du-logo-irix.md`
  summary: Conserver les mots-clés CSS `transparent`, `current` et `inherit` dans `frontend/tailwind.config.ts` (`theme.colors`) pour supporter `fill-current` (`EvidenceTable.tsx:482`) et les primitives Radix/shadcn.
  evidence: L'absence de `transparent`, `current` et `inherit` dans `theme.colors` est préexistante au `tailwind.config.ts` initial et empêche la compilation de `fill-current` et `bg-transparent`/`border-transparent` jusqu'à la Story 10.5.

- source_spec: `_bmad-output/implementation-artifacts/spec-10-4-centralisation-tanstack-query-registre-de-cles-et-scrutation.md`
  summary: Supprimer les constantes `ADR0008_*` / `DP05_*` et les helpers locaux `readRetryAfter` dupliqués dans `features/{evidence,plan,review,run}` lors de la migration de leurs hooks vers `usePollingQuery`.
  evidence: La duplication de ces constantes et parseurs `Retry-After` dans `features/evidence/constants.ts`, `features/plan/constants.ts`, `evidenceService.ts`, `planService.ts`, `reviewService.ts` et `runService.ts` est préexistante à la Story 10.4 ; la migration des hooks associés est planifiée en Épics 13 et 14.
