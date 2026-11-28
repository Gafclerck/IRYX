# IRIX - Design tokens v1.0.0 (scellé)

| Champ | Valeur |
|---|---|
| Projet | IRIX, plateforme d'investigation gérée par des agents IA |
| Version | 1.0.0 |
| Statut | Scellé le 28 novembre 2026, avec 4 réserves listées en section 10 |
| Thème | Sombre uniquement (fond noir neutre) |
| Origine | Audit d'identité visuelle IRIX (fichier irix-audit-identite-visuelle.md) |
| Règle de lecture | Chaque token indique sa source. La mention **hors recherche** signale une décision de conception que l'audit ne couvre pas. |

Ce fichier est la référence unique de l'identité visuelle d'IRIX en version 1. Toute valeur modifiée après ce point passe par une nouvelle version (section 9).

---

## 1. Principes directeurs

| # | Principe | Origine |
|---|---|---|
| P1 | Base neutre très sombre, une couleur d'accent principale, le reste en nuances | Modèle dominant relevé (Elastic, Blackpoint, Guardbase, MIND) |
| P2 | Neutres et couleur principale couvrent 80 à 90 % de la surface de chaque écran | Règle Guidepoint Security |
| P3 | Accents secondaires utilisés avec parcimonie | Cynet |
| P4 | Aucun état porté par la couleur seule : toujours une icône ou un libellé | Règle d'accessibilité Elastic UI |
| P5 | Le rouge est réservé à la gravité réelle | Cas CrowdStrike (rouge associé aux écrans d'erreur) |
| P6 | Une interface qui évoque un tableau de bord et non une alerte | Guardbase |

---

## 2. Couleurs : primitives

### 2.1 Neutres

| Token primitif | Hex | RGB | Source | Fiabilité |
|---|---|---|---|---|
| `black` | #000000 | 0, 0, 0 | CrowdStrike (noir) | Charte officielle |
| `shark` | #1C1E23 | 28, 30, 35 | Elastic (Shark) | Agrégateur (Brandfetch) |
| `midnight` | #343741 | 52, 55, 65 | Elastic (Midnight Blue) | Agrégateur (logo.dev) |
| `storm` | #A7A9AC | 167, 169, 172 | CrowdStrike (Storm) | Agrégateur (madegooddesigns) |
| `cloud` | #F8F8F8 | 248, 248, 248 | CrowdStrike (Cloud) | Agrégateur (madegooddesigns) |

### 2.2 Accents

| Token primitif | Hex | RGB | Source | Fiabilité |
|---|---|---|---|---|
| `science-blue` | #0B64DD | 11, 100, 221 | Elastic (Science Blue) | Agrégateur (Brandfetch, logo.dev) |
| `periwinkle` | #508DFF | 80, 141, 255 | Guardbase | Étude de cas (Abduzeedo) |
| `turquoise` | #48EFCF | 72, 239, 207 | Elastic (Turquoise) | Agrégateur (Brandfetch) |
| `acid-lime` | #EFF35F | 239, 243, 95 | Guardbase | Étude de cas (Abduzeedo) |

### 2.3 Sémantiques et données

| Token primitif | Hex | RGB | Source | Fiabilité |
|---|---|---|---|---|
| `signal-red` | #DC4E41 | 220, 78, 65 | Splunk (thème sombre) | Documentation Splunk Dashboard Studio |
| `amber` | #F9B110 | 249, 177, 16 | Elastic (Dark Yellow) | Agrégateur (brandcolorcode) |
| `leaf` | #7EB538 | 126, 181, 56 | CybersecInsider | **Faible** (valeur provisoire, réserve R1) |
| `hot-pink` | #EF5098 | 239, 80, 152 | Elastic (Hot Pink, converti depuis 239, 80, 152) | Agrégateur (logo.dev) |

---

## 3. Couleurs : tokens sémantiques

### 3.1 Surfaces et texte

| Token | Primitif | Hex | Rôle |
|---|---|---|---|
| `color-bg-canvas` | black | #000000 | Fond de page |
| `color-bg-surface` | shark | #1C1E23 | Cartes, panneaux, barre latérale, champs |
| `color-bg-raised` | midnight | #343741 | Survols, éléments surélevés, séparateurs |
| `color-text-primary` | cloud | #F8F8F8 | Texte principal |
| `color-text-secondary` | storm | #A7A9AC | Texte secondaire, métadonnées, placeholders |
| `color-border-subtle` | midnight | #343741 | Séparateurs décoratifs |
| `color-border-control` | storm | #A7A9AC | Bordure des champs et contrôles interactifs (voir 4.3) |

### 3.2 Couleur principale (accent)

| Token | Primitif | Hex | Rôle |
|---|---|---|---|
| `color-primary-fill` | science-blue | #0B64DD | Fond des boutons principaux |
| `color-on-primary` | white | #FFFFFF | Texte sur fond principal (5,41:1) |
| `color-primary-text` | periwinkle | #508DFF | Liens, élément actif, anneau de focus |
| `color-primary-fill-hover` | dérivé | #2374E0 | Survol du bouton (éclaircissement de 10 %) |
| `color-primary-fill-pressed` | dérivé | #0A5AC7 | Appui sur le bouton (assombrissement de 10 %) |

Les deux valeurs dérivées sont calculées à partir de #0B64DD. Elles ne viennent pas de l'audit (hors recherche), mais Elastic UI documente le principe d'éclaircir et d'assombrir une couleur de marque par fonction.

### 3.3 Rôles

| Token | Primitif | Hex | Rôle |
|---|---|---|---|
| `color-agent` | turquoise | #48EFCF | Tout ce qui est produit par un agent IA (marqueur, badge, contour). La couleur est sourcée, l'usage est une décision IRIX (hors recherche) |
| `color-highlight` | acid-lime | #EFF35F | Surbrillance rare : résultat clé, élément sélectionné |

### 3.4 États

| Token | Primitif | Hex | Rôle |
|---|---|---|---|
| `color-critical` | signal-red | #DC4E41 | Menace avérée uniquement |
| `color-warning` | amber | #F9B110 | Avertissement, anomalie à vérifier |
| `color-success` | leaf | #7EB538 | Contrôle validé (provisoire, réserve R1) |

### 3.5 Données (graphiques, 5 séries maximum)

| Série | Hex | Primitif |
|---|---|---|
| `chart-1` | #508DFF | periwinkle |
| `chart-2` | #48EFCF | turquoise |
| `chart-3` | #EF5098 | hot-pink |
| `chart-4` | #F9B110 | amber |
| `chart-5` | #A7A9AC | storm |

Source : échelle bleu, turquoise, rose d'Elastic UI. Au-delà de cinq séries, regrouper ou filtrer plutôt qu'ajouter une couleur.

---

## 4. Matrice de contraste

Ratios calculés avec la formule WCAG 2.1 (luminance relative). À confirmer avec un outil dédié avant mise en production.

### 4.1 Texte et couleurs sur les trois fonds

| Couleur | Sur canvas #000000 | Sur surface #1C1E23 | Sur raised #343741 |
|---|---|---|---|
| text-primary #F8F8F8 | 19,8:1 | 15,7:1 | 11,2:1 |
| text-secondary #A7A9AC | 8,9:1 | 7,1:1 | 5,0:1 |
| primary-text #508DFF | 6,6:1 | 5,2:1 | 3,7:1 |
| agent #48EFCF | 14,5:1 | 11,5:1 | 8,2:1 |
| highlight #EFF35F | 17,7:1 | 14,0:1 | 10,0:1 |
| critical #DC4E41 | 5,2:1 | 4,1:1 | 2,9:1 |
| warning #F9B110 | 11,3:1 | 9,0:1 | 6,4:1 |
| success #7EB538 | 8,6:1 | 6,8:1 | 4,8:1 |
| chart-3 #EF5098 | 6,3:1 | 5,0:1 | 3,5:1 |

### 4.2 Fonds de composants

| Combinaison | Ratio |
|---|---|
| Texte blanc sur primary-fill #0B64DD | 5,4:1 |

### 4.3 Consignes qui découlent de la matrice

1. `primary-text` ne sert pas de texte courant sur `bg-raised` (3,7:1, sous 4,5:1). Il reste acceptable pour du texte large et des éléments non textuels (3:1).
2. `critical` en texte courant n'atteint pas 4,5:1 sur `bg-surface` (4,1:1) et passe sous 3:1 sur `bg-raised` (2,9:1). Il se limite donc à des icônes, du texte large ou gras, ou à des badges avec fond sombre et libellé en `text-primary`. Sur `bg-raised`, ne pas l'utiliser seul.
3. `bg-raised` contre `bg-surface` n'offre qu'environ 1,4:1. Il structure l'espace mais ne suffit pas à délimiter un champ de saisie. D'où le token `border-control` (#A7A9AC) pour les bordures des champs et contrôles.
4. `chart-3` sur `bg-raised` passe sous 4,5:1 : l'éviter pour du texte, le garder pour des tracés.

---

## 5. Règles d'usage de la couleur

| Règle | Détail |
|---|---|
| R-C1 | Neutres plus couleur principale : 80 à 90 % de chaque écran (Guidepoint) |
| R-C2 | `color-critical` n'apparaît que pour une menace avérée, jamais en décoration |
| R-C3 | `color-agent` marque uniquement ce qui vient d'un agent IA, jamais un analyste humain |
| R-C4 | `color-highlight` : au plus un élément mis en évidence par vue |
| R-C5 | Chaque état est doublé d'une icône ou d'un libellé (P4) |
| R-C6 | Daltonisme : `agent` et `success` sont deux teintes proches, et `critical` et `chart-3` aussi. Toujours distinguer par icône, forme ou texte, jamais par la teinte seule |
| R-C7 | Pas de couleur codée en dur dans les composants : tout passe par les tokens sémantiques |

---

## 6. Typographie

### 6.1 Familles

| Token | Police | Rôle | Source |
|---|---|---|---|
| `font-display` | Plus Jakarta Sans | Titres | Substitut libre du sans géométrique gras de CrowdStrike (Sharp Sans, propriétaire) |
| `font-body` | Nunito Sans | Corps et interface | Blackpoint |
| `font-mono` | JetBrains Mono | Logs, identifiants, hashes, adresses IP, horodatages | **Hors recherche** (réserve R2) |
| `font-fallback` | Arial, sans-serif | Repli | Resolver |

### 6.2 Échelle typographique (hors recherche, réserve R3)

L'audit ne fournit qu'un repère : Resolver fixe 22 pt minimum pour les titres et 12 pt pour le corps. L'échelle ci-dessous est adaptée à une interface dense et reste à valider sur de vrais écrans.

| Token | Taille | Interligne | Graisse | Police | Usage |
|---|---|---|---|---|---|
| `text-display` | 32 px | 40 px | 700 | display | Titre de page principal |
| `text-h1` | 24 px | 32 px | 700 | display | Titre de section |
| `text-h2` | 20 px | 28 px | 600 | display | Titre de carte |
| `text-h3` | 16 px | 24 px | 600 | display | Sous-titre |
| `text-body` | 14 px | 20 px | 400 | body | Texte courant |
| `text-body-strong` | 14 px | 20 px | 700 | body | Emphase |
| `text-small` | 12 px | 16 px | 400 | body | Légendes, métadonnées |
| `text-mono` | 13 px | 20 px | 400 | mono | Données techniques |

### 6.3 Règles typographiques

| Règle | Détail |
|---|---|
| R-T1 | Maximum deux familles hors monospace : display pour les titres, body pour le reste |
| R-T2 | Données techniques toujours en `font-mono` : une confusion entre caractères voisins (0 et O, 1 et l) peut fausser une enquête |
| R-T3 | Licences : les trois polices sont libres sur Google Fonts. Vérifier la licence exacte avant tout hébergement local ou export PDF |
| R-T4 | Tester l'affichage des accents français et des caractères utilisés dans les noms propres d'Afrique de l'Ouest avant mise en production |

---

## 7. Icônes et motifs

| Token ou règle | Valeur | Source |
|---|---|---|
| `icon-style` | Trait fin, grille et épaisseur uniformes | **Hors recherche** (réserve R4) |
| `icon-size-sm` / `md` / `lg` | 16 / 20 / 24 px | Hors recherche |
| `icon-stroke` | 1,5 px | Hors recherche |
| R-I1 | Toute icône d'état accompagne la couleur (P4) | Elastic UI |
| R-I2 | Marqueur d'agent : une icône d'agent unique, associée à `color-agent`, pour distinguer l'action de l'IA | Décision IRIX (hors recherche) |
| R-I3 | Éviter le bouclier et le cadenas génériques, déjà saturés dans le secteur | CyberShield, Guardbase |
| `motif-dots` | Trame de points (dot-matrix), usage rare, un seul élément décoratif par vue | Guardbase |

Jeux d'icônes libres compatibles avec le style trait fin (à vérifier : licence) : Lucide, Phosphor, Tabler. Ils sont cités à titre de pistes, hors audit.

---

## 8. Ton rédactionnel et tokens structurels

### 8.1 Ton

| Règle | Détail | Source |
|---|---|---|
| R-W1 | Factuel, court, orienté action | Palo Alto Networks |
| R-W2 | Pas de vocabulaire anxiogène : « Anomalie détectée » plutôt que « Danger » | Guardbase |
| R-W3 | Terminologie figée : agent, preuve, source, hypothèse | Décision IRIX (hors recherche) |

### 8.2 Tokens structurels (hors recherche)

L'audit n'a pas relevé de règles de mise en page. Les valeurs suivantes sont des choix de conception cohérents avec une interface dense, à valider sur maquette.

| Catégorie | Token | Valeur |
|---|---|---|
| Espacement (base 4 px) | `space-1` à `space-6` | 4, 8, 12, 16, 24, 32 px |
| Espacement large | `space-7`, `space-8` | 48, 64 px |
| Rayon | `radius-sm` / `md` / `lg` | 4 / 6 / 8 px |
| Élévation | Pas d'ombres portées : on monte d'un niveau de surface (canvas, surface, raised) | Cohérent avec l'échelle de neutres de la section 3.1 |
| Mouvement | `motion-fast` / `motion-base` | 120 ms / 200 ms, easing standard |
| Accessibilité du mouvement | Respecter `prefers-reduced-motion` : suppression des animations non essentielles | WCAG |
| Focus | Anneau 2 px `color-primary-text`, décalage 2 px | Elastic UI (principe de focus visible) |

---

## 9. Gouvernance

| Règle | Détail |
|---|---|
| Versionnage | Numérotation sémantique : 1.0.0 (scellé). Un changement de valeur existante crée une version majeure (2.0.0). Un ajout de token crée une version mineure (1.1.0). Une correction de documentation crée un correctif (1.0.1) |
| Valeurs immuables | Aucune valeur de ce fichier n'est modifiée sur place. Toute évolution passe par une nouvelle version et une ligne dans le journal ci-dessous |
| Nommage stable | Les noms des tokens sémantiques ne changent pas, seules leurs valeurs peuvent évoluer entre versions majeures |
| Source unique | Les composants lisent uniquement les variables CSS de la section 11 |
| Contrôle avant production | Vérification des contrastes (section 4) et simulation daltonisme avant chaque mise en production |

### Journal des versions

| Version | Date | Changement |
|---|---|---|
| 1.0.0 | 28 novembre 2026 | Scellement initial |

---

## 10. Réserves au scellement

| # | Réserve | Action prévue |
|---|---|---|
| R1 | `color-success` (#7EB538) vient d'une source faible. Il est aussi proche du turquoise des agents | Remplacer par un vert validé en contraste et distinct de `color-agent`. Prévu en 1.1.0 |
| R2 | `font-mono` (JetBrains Mono) est hors recherche | Tester sur de vrais logs, comparer avec IBM Plex Mono et Fira Code |
| R3 | Échelle typographique et tokens structurels hors recherche | Valider sur un tableau de bord réel |
| R4 | Style des icônes hors recherche | Choisir le jeu d'icônes après test de lisibilité |

Un changement de couleur principale est possible sans toucher aux neutres, aux états ni aux règles : voir le fichier de propositions de la version 2.

---

## 11. Variables CSS

```css
:root {
  color-scheme: dark;

  /* Primitives : neutres */
  --irix-ref-black: #000000;
  --irix-ref-shark: #1C1E23;
  --irix-ref-midnight: #343741;
  --irix-ref-storm: #A7A9AC;
  --irix-ref-cloud: #F8F8F8;

  /* Primitives : accents */
  --irix-ref-science-blue: #0B64DD;
  --irix-ref-periwinkle: #508DFF;
  --irix-ref-turquoise: #48EFCF;
  --irix-ref-acid-lime: #EFF35F;

  /* Primitives : états et données */
  --irix-ref-signal-red: #DC4E41;
  --irix-ref-amber: #F9B110;
  --irix-ref-leaf: #7EB538;
  --irix-ref-hot-pink: #EF5098;

  /* Sémantique : surfaces et texte */
  --irix-color-bg-canvas: var(--irix-ref-black);
  --irix-color-bg-surface: var(--irix-ref-shark);
  --irix-color-bg-raised: var(--irix-ref-midnight);
  --irix-color-text-primary: var(--irix-ref-cloud);
  --irix-color-text-secondary: var(--irix-ref-storm);
  --irix-color-border-subtle: var(--irix-ref-midnight);
  --irix-color-border-control: var(--irix-ref-storm);

  /* Sémantique : couleur principale */
  --irix-color-primary-fill: var(--irix-ref-science-blue);
  --irix-color-on-primary: #FFFFFF;
  --irix-color-primary-text: var(--irix-ref-periwinkle);
  --irix-color-primary-fill-hover: #2374E0;
  --irix-color-primary-fill-pressed: #0A5AC7;

  /* Sémantique : rôles et états */
  --irix-color-agent: var(--irix-ref-turquoise);
  --irix-color-highlight: var(--irix-ref-acid-lime);
  --irix-color-critical: var(--irix-ref-signal-red);
  --irix-color-warning: var(--irix-ref-amber);
  --irix-color-success: var(--irix-ref-leaf);

  /* Données */
  --irix-chart-1: var(--irix-ref-periwinkle);
  --irix-chart-2: var(--irix-ref-turquoise);
  --irix-chart-3: var(--irix-ref-hot-pink);
  --irix-chart-4: var(--irix-ref-amber);
  --irix-chart-5: var(--irix-ref-storm);

  /* Typographie */
  --irix-font-display: "Plus Jakarta Sans", Arial, sans-serif;
  --irix-font-body: "Nunito Sans", Arial, sans-serif;
  --irix-font-mono: "JetBrains Mono", ui-monospace, monospace;

  /* Espacement */
  --irix-space-1: 4px;
  --irix-space-2: 8px;
  --irix-space-3: 12px;
  --irix-space-4: 16px;
  --irix-space-5: 24px;
  --irix-space-6: 32px;
  --irix-space-7: 48px;
  --irix-space-8: 64px;

  /* Rayons */
  --irix-radius-sm: 4px;
  --irix-radius-md: 6px;
  --irix-radius-lg: 8px;

  /* Mouvement */
  --irix-motion-fast: 120ms;
  --irix-motion-base: 200ms;
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --irix-motion-fast: 0ms;
    --irix-motion-base: 0ms;
  }
}
```
