# Audit Accessibilité WCAG 2.1 AA & Daltonisme — Design System V1

Date : 2026-11-29  
Périmètre : Application IRIX Frontend (`sources-frontend/design/irix-design-tokens-v1.md`)  
Résolution de référence : `1280×720` (zéro défilement horizontal, focus clavier `2px` `#508DFF`).

## 1. Vérification des contrastes WCAG 2.1 AA (Luminance relative)

| Paire sémantique | Couleur premier plan | Couleur fond | Ratio mesuré | Seuil AA | Statut |
|---|---|---|---|---|---|
| `text-primary` sur `bg-canvas` | `#F8F8F8` | `#000000` | `19.8:1` | `4.5:1` | Conforme |
| `text-primary` sur `bg-surface` | `#F8F8F8` | `#1C1E23` | `15.7:1` | `4.5:1` | Conforme |
| `text-primary` sur `bg-raised` | `#F8F8F8` | `#343741` | `11.2:1` | `4.5:1` | Conforme |
| `text-secondary` sur `bg-surface` | `#A7A9AC` | `#1C1E23` | `7.1:1` | `4.5:1` | Conforme |
| `text-secondary` sur `bg-raised` | `#A7A9AC` | `#343741` | `5.0:1` | `4.5:1` | Conforme |
| `on-primary` sur `primary-fill` | `#FFFFFF` | `#0B64DD` | `5.4:1` | `4.5:1` | Conforme |
| `primary-text` sur `bg-surface` | `#508DFF` | `#1C1E23` | `5.2:1` | `4.5:1` | Conforme |
| `agent` sur `bg-canvas` (`AgentBadge`) | `#48EFCF` | `#000000` | `14.5:1` | `4.5:1` | Conforme |
| `warning` sur `bg-surface` (`HumanGateBanner`) | `#F9B110` | `#1C1E23` | `9.0:1` | `4.5:1` | Conforme |
| `critical` (icône + bordure) + `text-primary` sur `bg-canvas` | `#DC4E41` / `#F8F8F8` | `#000000` | `5.2:1` / `19.8:1` | `3.0:1` / `4.5:1` | Conforme (Règle 4.3) |

### Règle de mitigation section 4.3
- `critical` (`#DC4E41`) n'est **jamais** utilisé en petit texte courant sur `bg-surface` (`4.1:1`) ou `bg-raised` (`2.9:1`). Les badges et bannières critiques associent systématiquement un fond sombre `bg-canvas`, une bordure `border-critical`, un libellé `text-primary` (`#F8F8F8`, `19.8:1`) et une icône dédiée `text-critical`.
- `primary-text` (`#508DFF`) n'est pas utilisé en petit texte sur `bg-raised` (`3.7:1`).

## 2. Audit Daltonisme (Deutéranopie / Protanopie / Tritanopie — Règle R-C6)

| Paire proche | Risque daltonisme | Mesure de différenciation appliquée |
|---|---|---|
| `color-agent` (`#48EFCF`) vs `color-success` (`#7EB538`) | Confusion vert/turquoise sous tritanopie/deutéranopie | `AgentBadge` associe systématiquement l'icône `Bot` + le préfixe textuel explicite (`IA` / `Analyste IA`), tandis que `success` associe `CheckCircle2` + le libellé majuscule (`VALIDÉ`, `INTÈGRE`, `SUCCÈS`). |
| `color-critical` (`#DC4E41`) vs `chart-3` (`#EF5098`) | Confusion rouge/magenta sous deutéranopie/protanopie | `SeverityBadge` `critical` associe l'icône octogonale `AlertOctagon` + le libellé `CRITIQUE` ; `high` utilise `AlertTriangle` + `ÉLEVÉE` ; `medium` utilise `AlertCircle` + `MOYENNE` ; `low` utilise `Info` + `FAIBLE`. |
| Portes humaines `H1`/`H2`/`H3` (`warning` `#F9B110`) vs actions IA (`agent` `#48EFCF`) | Séparation stricte IA / Humain | `HumanGateBanner` utilise exclusivement `UserCheck` + `Porte H1/H2/H3 — VALIDATION HUMAINE REQUISE` et `warning`, jamais `AgentBadge`. |

## 3. Navigation Clavier & Responsive (`1280×720`)
- Focus visible : anneau `2px` `primary-text` (`#508DFF`) avec décalage `2px` (`focus-visible:ring-2`).
- Piège de focus et restauration : `Dialog` (modale création dossier, arbitrage H1, annulation run) et `Sheet` (tiroirs Preuves, Source Chronologie, Audit) s'appuient sur `@radix-ui/react-dialog` (`Escape` ferme et restaure le focus sur l'élément déclencheur).
- Absence de défilement horizontal vérifiée par test E2E Playwright sur `1280×720`.
