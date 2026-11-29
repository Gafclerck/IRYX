# IRYX — Plateforme d'Investigation Numérique (DFIR) & d'Analyse de Fraudes Optimisée par IA

[![Python Version](https://img.shields.io/badge/python-3.12%20%7C%203.13-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![LangGraph](https://img.shields.io/badge/Orchestration-LangGraph%200.2+-orange.svg)](https://github.com/langchain-ai/langgraph)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%2016-336791.svg?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Celery](https://img.shields.io/badge/Async%20Workers-Celery%205.4-37814A.svg?logo=celery&logoColor=white)](https://docs.celeryq.dev/)
[![Tests](https://img.shields.io/badge/Tests-871%20passed-success.svg)](backend/tests)
[![Code Style](https://img.shields.io/badge/Code%20Style-Ruff-black.svg)](https://docs.astral.sh/ruff/)

---

## 1. Présentation Générale

**IRYX** est une plateforme d'investigation numérique (*Digital Forensics and Incident Response* — **DFIR**) et d'analyse de fraudes complexes, orchestrée par des agents d'intelligence artificielle spécialisés et rigoureusement supervisée par des analystes humains (*Human-in-the-Loop*).

Face à l'augmentation critique du volume d'artefacts forensiques (images mémoires de plusieurs dizaines de gigaoctets, ruches de registre Windows, journaux d'événements EVTX massifs) et à la pénurie globale d'experts seniors en réponse à incident, **IRYX** automatise le travail laborieux de collecte, normalisation et pré-corrélation, tout en éliminant les hallucinations d'IA grâce à une **séparation stricte entre inférence probabiliste et validation déterministe**.

```mermaid
flowchart LR
    subgraph EvidenceLayer["1. Ingestion & Preuves"]
        RAW["Artefacts Bruts<br/>(EVTX, RAM, Registre, Logs)"] --> INGEST["Streaming Ingestion & SHA-256 Seal"]
        INGEST --> RO_STORE[("Stockage Lecture Seule<br/>(Read-Only Storage)")]
    end

    subgraph ForensicCore["2. Gateway Forensique & Sandbox"]
        RO_STORE --> TOOLS["Outils Déterministes Isolés<br/>(python-evtx, regipy, dissect, volatility3)"]
        TOOLS --> OBS[("Observations Normalisées<br/>(PostgreSQL UTC)")]
    end

    subgraph Orchestrator["3. Orchestrateur LangGraph & Rôles IA"]
        PLANNER["Agent Planner"] --> H1{"Porte H1<br/>Validation Plan"}
        H1 --> EXECUTOR["Agent Executor"]
        EXECUTOR --> TOOLS
        OBS --> ANALYST["Agent Analyst"]
        ANALYST --> VERIFIER["Verifier Déterministe<br/>(Zéro LLM)"]
        VERIFIER --> H2{"Porte H2<br/>Validation Findings"}
        H2 --> PRESIDIO["Pseudonymisation PII<br/>(Presidio)"]
        PRESIDIO --> H3{"Porte H3<br/>Autorisation Externe"}
        H3 --> RAPPORTEUR["Agent Rapporteur<br/>(Synthèse & Rapport)"]
    end

    style H1 fill:#ff9800,stroke:#e65100,stroke-width:2px,color:#fff
    style H2 fill:#ff9800,stroke:#e65100,stroke-width:2px,color:#fff
    style H3 fill:#e91e63,stroke:#880e4f,stroke-width:2px,color:#fff
    style VERIFIER fill:#4caf50,stroke:#1b5e20,stroke-width:2px,color:#fff
```

---

## 2. Principes Directeurs & Invariants de Conception

La conception d'IRYX repose sur des règles de sécurité et de rigueur forensique intangibles :

1. **Priorité absolue à la preuve (*Evidence-First*)** :
   - Tout fichier importé est streamé par blocs de 64 Ko, stocké sur un volume monté exclusivement en **lecture seule** (`read-only`) pour tous les conteneurs et workers, et scellé immédiatement par une **empreinte cryptographique SHA-256**.
   - L'écrasement silencieux d'une preuve est strictement interdit ; chaque nouvel upload génère une entité distincte et horodatée.
2. **Supervision humaine incontournable (*Human-in-the-Loop*)** :
   - Aucune décision opérationnelle ni action de diagnostic lourd n'est exécutée en roue libre par un agent. Le système impose trois portes de synchronisation bloquantes :
     - **Porte H1** : Validation humaine du plan d'outils proposé par le `Planner` avant toute exécution technique.
     - **Porte H2** : Validation humaine des constats techniques (`Findings`) après vérification formelle.
     - **Porte H3** : Autorisation explicite de transmission externe avant toute génération de rapport assistée par un LLM distant.
3. **Vérificateur 100% Déterministe (*Strictly Zero-LLM Verifier*)** :
   - Pour éliminer tout risque d'affabulation ou d'hallucination, le composant `Verifier` est un algorithme purement déterministe (SQL / intégrité de graphe). Il refuse automatiquement tout finding dont les identifiants d'observations ou d'outils ne correspondent pas exactement à la base de données.
4. **Exécution isolée et hermétique (*Forensic Gateway Sandbox*)** :
   - Aucun agent n'a accès à un shell système (`/bin/bash`, PowerShell, CMD).
   - Les outils techniques s'exécutent en environnement confiné : utilisateur non privilégié (`non-root`), réseau coupé (`air-gap` / `network: none`), temporisation d'exécution stricte (30s à 300s) et troncature contextuelle de sécurité (maximum 50 enregistrements réinjectés dans le contexte LLM pour éviter tout déni de service par saturation de contexte).
5. **Journalisation d'audit immuable en ajout seul (*Append-Only Audit Trail*)** :
   - Toute action sensible (authentification, accès dossier, téléversement de preuve, arbitrage H1/H2/H3, exécution d'outil, export) fait l'objet d'un événement d'audit (`AuditEvent`) scellé avec son empreinte de contenu. Les opérations `UPDATE` et `DELETE` sont formellement bloquées au niveau de la couche SQL.

---

## 3. Rôles des Agents Spécialisés

Le cycle d'investigation est articulé autour de rôles d'agents aux responsabilités strictement étanches :

| Rôle | Type d'Exécution | Mission Principale | Ce qu'il ne fait JAMAIS |
|---|---|---|---|
| **Planner** | Inférence LLM | Analyse la demande initiale et l'inventaire des preuves disponibles. Propose un plan d'investigation borné de 4 à 8 étapes techniques. | Ne lance aucun outil technique direct. Ne lit jamais le contenu des preuves brutes. |
| **Executor** | Procédural déterministe | Reçoit le plan validé par l'humain (Porte H1). Dispatche séquentiellement chaque étape vers la Gateway d'outils. | Ne génère aucun texte libre. N'exécute aucune commande système arbitraire hors registre. |
| **Analyst** | Inférence LLM | Interroge la base des `Observation` normalisées, identifie les corrélations suspectes et formule des constats (`Finding`). | N'invente aucun fait. Ne référence aucune preuve absente de la base relationnelle. |
| **Verifier** | Algorithmique pur (**Zéro LLM**) | Valide l'admissibilité de chaque finding en vérifiant la présence effective des observations et exécutions citées. | N'utilise aucun modèle d'IA. Ne produit aucune déduction sémantique. |
| **Corrélateur** | Moteur temporel SQL | Agrège les observations hétérogènes (EVTX, logs, ruches, RAM) et produit une frise chronologique unifiée ordonnée en UTC. | Ne modifie pas les horodatages originaux. N'invente pas d'événements intermédiaires. |
| **Rapporteur** | Inférence LLM (sous H3) | Rédige le document de synthèse d'incident (Markdown / JSON scellé) à partir des findings certifiés et des données pseudonymisées. | Ne consulte aucune donnée brute. Ne contacte jamais de LLM externe sans pseudonymisation préalable. |

---

## 4. Registre des Outils Forensiques Intégrés

Tous les analyseurs techniques sont encapsulés au sein du registre sécurisé de la **Forensic Gateway** :

| Nom de l'Outil | Bibliothèque Sous-Jacente | Périmètre & Artefacts Pris en Charge | Timeout |
|---|---|---|---|
| `hash_sha256` | `hashlib` (Standard Python) | Hachage cryptographique de fichiers de preuve ou segments de blocs. | 30 s |
| `parse_text_logs` | Standard Python / Regex | Parsing structuré de fichiers de logs texte brut et CSV, normalisation UTC. | 60 s |
| `parse_evtx` | `python-evtx` (Pur Python) | Journaux d'événements Windows : canaux `Security`, `System`, `PowerShell` (EventID 4104). | 180 s |
| `parse_registry` | `regipy` (Pur Python) | Ruches de registre Windows (SYSTEM, SOFTWARE, NTUSER.DAT) : persistance Run/RunOnce, profils. | 120 s |
| `parse_execution` | `dissect` (Pur Python) | Artefacts d'exécution Windows récents (fichiers Prefetch). | 120 s |
| `analyze_memory` | `volatility3 == 2.7.0` | Analyse de captures RAM avec symboles ISF préchargés hors ligne. Plugins autorisés : `windows.info`, `windows.pslist`, `windows.pstree`, `windows.cmdline`, `windows.netscan`, `windows.malware.malfind`. | 300 s |

---

## 5. Architecture Technique Globale

Le système est conçu sous forme d'un **monolithe modulaire** complété par un pool de **workers Celery** asynchrones :

```mermaid
graph TD
    Client["Client Web / Frontend<br/>(React, Vite, TanStack Query)"]
    API["API Gateway FastAPI<br/>(Python 3.12 / 3.13)"]
    
    subgraph CoreBackend["Monolithe Modulaire Backend"]
        AuthMod["Module Auth & RBAC<br/>(Argon2, PyJWT)"]
        CaseMod["Module Cases & Tenancy<br/>(verify_case_access)"]
        EvidMod["Module Evidence<br/>(Multipart Stream & SHA-256)"]
        GateMod["Module Gateway Forensique<br/>(Tool Registry & Sandbox)"]
        OrchMod["Module Orchestrateur<br/>(LangGraph & Checkpointer)"]
        AnalMod["Module Analytics<br/>(Observations, Findings & Verifier)"]
    end

    subgraph AsyncPipeline["Traitement Asynchrone"]
        Redis[("Redis 7<br/>Broker & Cache")]
        CeleryWorker["Workers Celery<br/>(Ingestion, Forensics, LangGraph)"]
    end

    subgraph Persistence["Source Unique de Vérité"]
        Postgres[("PostgreSQL 16<br/>Données, États, Audit Append-only,<br/>Checkpoints LangGraph")]
        EvidenceVol[("Volume Preuves Scellées<br/>(Montage Local Read-Only)")]
    end

    Client -->|HTTP REST JSON / Bearer JWT| API
    API --> AuthMod
    API --> CaseMod
    API --> EvidMod
    API --> GateMod
    API --> OrchMod
    API --> AnalMod

    EvidMod -.->|Tâches d'ingestion >500ms| Redis
    OrchMod -.->|Exécutions d'enquêtes| Redis
    Redis --> CeleryWorker
    CeleryWorker --> GateMod
    GateMod --> EvidenceVol
    
    CoreBackend -->|SQLAlchemy 2.x + Psycopg 3| Postgres
    CeleryWorker -->|Transactions & Checkpoints| Postgres
```

---

## 6. Structure du Dépôt

```text
IRYX/
├── backend/                       # Socle applicatif serveur (FastAPI, SQLAlchemy, Celery)
│   ├── migrations/                # Scripts de migrations de schéma Alembic (001 à 007)
│   ├── src/iryx/                  # Code source modulaire Python
│   │   ├── ai/                    # Client LLM unifié compatible OpenAI, prompts & schémas
│   │   ├── analytics/             # Observations, Findings et composant Verifier déterministe
│   │   ├── api/                   # Dépendances API communes et sessions DB
│   │   ├── auth/                  # Modèles User/Membership, hachage Argon2 et jetons JWT
│   │   ├── cases/                 # Dossiers d'investigation et sécurité multi-tenant
│   │   ├── core/                  # Configuration BaseSettings, sécurité, logging JSON, Celery
│   │   ├── db/                    # Moteur SQLAlchemy 2.x et initialisation des sessions
│   │   ├── evidence/              # Upload streaming, hachage SHA-256 et tâches Celery
│   │   ├── gateway/               # Registre d'outils, exécuteur confiné et parsers forensiques
│   │   │   └── tools/             # Analyseurs EVTX, Registre, Prefetch, Volatility 3, Logs
│   │   ├── orchestrator/          # Machine d'états LangGraph, checkpointer Postgres, portes H1/H2/H3
│   │   ├── organizations/         # Gestion multi-organisations et rôles RBAC
│   │   └── main.py                # Point d'entrée de l'application FastAPI & middlewares
│   ├── tests/                     # Suite complète de tests unitaires et d'intégration (871 tests)
│   ├── .env.example               # Modèle exhaustif des variables d'environnement
│   ├── alembic.ini                # Configuration du gestionnaire de migrations Alembic
│   ├── pyproject.toml             # Déclaration des dépendances et métadonnées du paquet iryx
│   └── README.md                  # Documentation technique spécialisée du back-end
│
├── docs/                          # Spécifications détaillées, décisions d'architecture et contrats
│   ├── adr/                       # Décisions d'architecture formelles (ADR-0001 à ADR-0011)
│   ├── contrat/                   # Contrat d'interface OpenAPI normalisé (openapi.json)
│   ├── frontend/                  # Documentation des écrans, routes et tokens du client web
│   ├── 00-contexte-produit.md     # Vision produit, personas et promesse de valeur
│   ├── 01-architecture-technique.md# Décisions technologiques figées (D-01 à D-26)
│   ├── 02-agents-et-outils.md     # Spécifications de la Gateway et contrats des agents
│   ├── 03-modele-de-donnees.md    # Schéma des 13 entités et invariants relationnels
│   ├── 04-securite-et-gates.md    # Règles de cloisonnement, portes H1/H2/H3 et Presidio
│   ├── 05-conventions-backend.md  # 14 règles de développement et critères bloquants
│   ├── 06-perimetre-mvp.md        # Délimitation stricte du périmètre MVP
│   ├── 07-api-llm-et-dependances.md# Configuration des modèles LLM et versions logicielles
│   └── 08-architecture-backend.md # Index de référence de l'architecture backend
│
├── sources-frontend/              # Spécifications UX, design tokens et guide frontend
│   └── design/                    # Tokens de conception JSON et palette graphique IRYX
│
├── pyproject.toml                 # Workspace UV racine et configuration Pytest globale
└── README.md                      # Le présent document
```

---

## 7. Prérequis & Stack Technologique

### Prérequis Système
- **Système d'exploitation** : Linux, macOS ou Windows avec WSL2 / PowerShell.
- **Python** : Version `>= 3.12` (compatible 3.13).
- **Gestionnaire de paquets** : [uv](https://docs.astral.sh/uv/) (recommandé pour sa rapidité et reproductibilité) ou `pip`.
- **Base de données** : PostgreSQL 16+.
- **Courtier de messages** : Redis 7+.

### Dépendances Logicielles Clés
| Composant | Technologie | Rôle |
|---|---|---|
| **API Web** | FastAPI >= 0.115 | Framework HTTP asynchrone haute performance |
| **Validation** | Pydantic v2 & Pydantic-Settings | Validation stricte des données et chargement d'environnement |
| **ORM & Driver** | SQLAlchemy 2.0+ & Psycopg 3 | Requêtage typé et pool de connexions PostgreSQL natif |
| **Migrations** | Alembic >= 1.13 | Suivi et application transactionnelle des schémas SQL |
| **Workers Asynchrones** | Celery 5.4+ & Redis 7 | Exécution en arrière-plan des tâches lourdes (>500ms) |
| **Orchestration d'IA** | LangGraph >= 0.2.20 | Graphe d'états d'investigation avec reprise sur incident |
| **Point de Contrôle** | LangGraph Checkpoint Postgres | Sauvegarde transactionnelle de l'état de l'orchestrateur |
| **Client LLM** | SDK Officiel `openai` + `tenacity` | Interface unifiée pour modèles compatibles OpenAI / locaux |
| **Sécurité & Hash** | `pwdlib[argon2]`, `pyjwt`, `hashlib` | Hachage de mots de passe, tokens JWT et empreintes SHA-256 |
| **Outils Forensiques** | `python-evtx`, `regipy`, `dissect`, `volatility3` | Analyseurs d'artefacts systèmes et captures mémoire |

---

## 8. Démarrage Rapide (Docker Compose — D-22)

La topologie de référence est mono-serveur : `postgres` (PostgreSQL 16), `redis` (Redis 7), `iryx-api` et `iryx-worker`. Un cinquième service `iryx-analysis`, profilé, est réservé aux analyses forensiques à la demande et ne démarre pas par défaut. Un seul port est publié sur l'hôte : `8000`.

### 8.1 Cloner le Dépôt
```bash
git clone https://github.com/votre-organisation/iryx.git
cd iryx
```

### 8.2 Configurer les Variables d'Environnement
Copiez le modèle, puis renseignez les valeurs (le fichier `backend/.env` n'est jamais versionné) :
```bash
cp backend/.env.example backend/.env
```
Valeurs à vérifier impérativement avant le démarrage :

- `SECRET_KEY` : obligatoire dès l'import de l'application ;
- `JWT_SECRET_KEY` : remplacer la valeur de développement en production ;
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` : utilisés par Compose pour le service PostgreSQL et pour construire l'URL interne de l'API et du worker.

Dans les conteneurs, `DATABASE_URL`, `REDIS_URL` et `CELERY_*` sont remplacés par les hôtes internes `postgres` et `redis` : les valeurs `localhost` du modèle ne servent qu'au développement hors Docker. Les ports `5432` et `6379` ne sont pas publiés sur l'hôte.

### 8.3 Prérequis : Symboles Volatility 3 (D-26)
L'image worker exige une archive ISF Windows fournie localement par l'opérateur :
```bash
mkdir -p backend/docker/symbols
cp /chemin/fourni/windows.zip backend/docker/symbols/windows.zip
sha256sum backend/docker/symbols/windows.zip
```
Empreinte attendue : `231d69735b9a5482b16bdbf1ec356e0a95574c44079e68dfb02ebddb34d55f3e`. Sous PowerShell : `Get-FileHash -Algorithm SHA256 backend\docker\symbols\windows.zip`.

L'archive est extraite dans `/opt/volatility3/symbols` pendant le build et vérifiée par SHA-256. Aucun téléchargement de symboles n'est effectué, ni au build ni au runtime. Une archive absente ou non conforme fait échouer le build avec un message explicite nommant le chemin et le hash attendu. `backend/docker/symbols/windows.zip` est ignoré par git.

### 8.4 Démarrer la Plateforme
Depuis `backend/` :
```bash
cd backend
docker compose up -d --build
docker compose ps
```
Les quatre services doivent atteindre l'état `healthy`. L'entrypoint API attend PostgreSQL (`pg_isready`), applique `alembic upgrade head` jusqu'à la révision `010`, puis seulement alors ouvre le port HTTP : aucune requête n'est servie avant la fin des migrations. Sa sonde accepte aussi `POSTGRES_HOST` (défaut `postgres`), `POSTGRES_PORT` (défaut `5432`) et `PG_READY_TIMEOUT_SECONDS` (défaut `60`, entier positif).

### 8.5 Vérifications
```bash
# Configuration résolue (le démon Docker n'est pas nécessaire)
docker compose config --quiet

# API en bonne santé
curl -fsS --max-time 5 http://localhost:8000/health

# Tête des migrations (doit afficher 010)
docker compose exec iryx-api alembic current

# identité non-root attendue dans les deux conteneurs applicatifs
docker compose exec iryx-api id
docker compose exec iryx-worker id

# Logs structurés JSON sur stdout
docker compose logs --tail=100
```
La commande `id` doit retourner `uid=10001(iryx) gid=10001(iryx)`. La documentation OpenAPI/Swagger reste disponible sur `http://localhost:8000/docs`.

**Sans `.env`**, `docker compose config` échoue explicitement sur la variable manquante, sans valeur par défaut sensible.

### 8.6 Durcissement et isolation réseau (NFR-SEC-02)
`iryx-api`, `iryx-worker` et `iryx-analysis` suppriment toutes leurs capacités (`cap_drop: ["ALL"]`) et refusent l'élévation de privilèges (`no-new-privileges:true`) ; ils exécutent leurs processus sous `10001:10001`. Les téléversements atterrissent dans `/data/evidence/staging` (`evidence_staging_data`, `EVIDENCE_STAGING_PATH`), qui reste writable : les fichiers scellés y sont conservés après verrouillage `0o440`. Le montage `/data/evidence/raw` (`evidence_data`, `EVIDENCE_STORAGE_PATH`) est `:ro` : c'est une source d'entrée immuable pour les analyses, jamais une destination d'écriture. Les symboles ISF restent montés `:ro` dans les conteneurs forensiques et leur empreinte SHA-256 est vérifiée au build.

Avant la première exécution de `iryx-analysis`, construisez son image (le build du worker par `docker compose up -d --build` suffit aussi) :
```bash
docker compose --profile analysis build iryx-analysis
```

Le service est profilé : `docker compose up -d` ne le démarre pas. Il réutilise l'image worker avec `network_mode: none`. Sa commande par défaut lance une sonde TCP externe :
```bash
docker compose --profile analysis run --rm iryx-analysis
```
La sonde doit échouer avec `Network is unreachable` (errno `ENETUNREACH`) et renvoyer le code `0`. Si une connexion aboutit ou si l'erreur est différente, elle renvoie un code non nul avec un message explicite ; aucun repli réseau n'est tenté.

Pour exécuter une analyse forensique à la demande, surchargez la commande : l'entrypoint du worker reste libre et le réseau reste coupé.
```bash
docker compose --profile analysis run --rm iryx-analysis <commande-d'analyse>
```

`docker inspect` ne s'applique pas à un conteneur lancé avec `--rm` : il est supprimé dès son retour. Pour les services persistants, repérez leurs identifiants avec `docker compose ps`, puis :
```bash
docker inspect <ID ou nom de iryx-api> <ID ou nom de iryx-worker>
```
Pour inspecter `iryx-analysis`, créez le conteneur sans le démarrer, puis nettoyez-le :
```bash
docker compose --profile analysis create iryx-analysis
docker inspect <ID ou nom du conteneur analysis>
docker compose --profile analysis rm -f iryx-analysis
```
Ces inspections doivent confirmer `CapDrop: ["ALL"]` et `SecurityOpt: ["no-new-privileges:true"]` sur les trois services applicatifs.

**Migration des volumes 9.1.** Si un volume `evidence_data` préexistant contenait des preuves scellées sous l'ancien `/data/evidence/staging/`, ces fichiers apparaissent désormais en lecture seule sous `/data/evidence/raw/staging/`. Copiez-les dans le nouveau staging avant de basculer :
```bash
docker compose run --rm iryx-worker cp -a /data/evidence/raw/staging/. /data/evidence/staging/
```

### 8.7 Arrêt et Nettoyage
```bash
docker compose down        # conserve les volumes nommés
docker compose down -v     # supprime aussi les volumes (destructif)
```

### 8.8 Mode Manuel (développement hors Compose)
```bash
uv sync
cd backend
uv run alembic upgrade head
uv run uvicorn iryx.main:app --host 0.0.0.0 --port 8000 --reload
#Dans un second terminal :
uv run celery -A iryx.core.celery_app worker --loglevel=info --pool=threads --concurrency=4
```
Ce mode ne remplace pas Compose : PostgreSQL 16 et Redis 7 doivent déjà être disponibles, et les hôtes `localhost` du `.env` sont alors utilisés.

### 8.9 Jeu de Données de Démonstration (Story 9.3)
Une base migrée (`alembic upgrade head`) et un `backend/.env` valide — au minimum `SECRET_KEY` et `DATABASE_URL` — sont requis. Le seed est idempotent : il peut être relancé sans créer de doublon et répare les preuves manquantes ou partiellement scellées. Il n'exige pas de broker Celery : le scellement appelle directement le pipeline d'ingestion.

```bash
cd backend
uv run python -m iryx.scripts.seed_data
```

En environnement Compose, exécutez-le dans le conteneur API (base et staging y sont déjà configurés) :

```bash
docker compose exec iryx-api python -m iryx.scripts.seed_data
```

Le script crée ou met à jour :

- l'organisation `Banque Atlantique DFIR` ;
- quatre comptes actifs avec mots de passe argon2id :

| Email | Mot de passe | Rôle |
|-------|--------------|------|
| `admin@iryx.local` | `Admin12345!` | `admin` |
| `analyst@iryx.local` | `Analyst12345!` | `analyst` |
| `investigator@iryx.local` | `Investigator12345!` | `investigator` |
| `auditor@iryx.local` | `Auditor12345!` | `viewer` |

- le dossier `open` `Attaque Ransomware Serveur AD` ;
- trois preuves générées localement, sans téléchargement, puis scellées via le pipeline d'ingestion (SHA-256, type détecté, permissions `0o440`, run `completed`) : `Security.evtx` (Event IDs 4624 et 4688), `POWERSHELL.EXE-DEMO1234.pf` et `MEMORY.DMP`.

> **Avertissement** — Ces identifiants sont réservés à la démonstration. En dehors d'un environnement de démo, utilisez des mots de passe robustes et personnalisés, et ne réutilisez jamais ces comptes en production.

### 8.10 Validation et Démonstration E2E (Story 9.4)
Une fois la pile démarrée et le jeu de données de démonstration initialisé (Section 8.9), exécutez le test d'acceptation de bout en bout (12 étapes couvrant JWT, RBAC, téléversement/scellement SHA-256, LangGraph + portes H1/H2/H3, Gateway, Verifier, timeline UTC, Presidio, rapports Markdown/JSON scellés et audit append-only Invariant 3) :

```bash
# Depuis le conteneur API (avec fournisseur LLM compatible OpenAI configuré dans backend/.env)
cd backend
docker compose exec iryx-api python -m iryx.scripts.test_e2e_investigation_flow --base-url http://127.0.0.1:8000

# Ou depuis l'hôte (ajoutez --skip-db-audit-check si PostgreSQL 5432 n'est pas exposé sur l'hôte)
uv run python -m iryx.scripts.test_e2e_investigation_flow --base-url http://127.0.0.1:8000 --skip-db-audit-check

# Mode autonome hors ligne / CI (base SQLite isolée + stubs Celery/LLM locaux au script)
uv run python -m iryx.scripts.test_e2e_investigation_flow --mode local-demo
```

En cas de succès complet, le script affiche `DÉMONSTRATION ET VALIDATION COMPLÈTE DU MVP IRYX RÉUSSIE` et termine avec le code de sortie `0`. Toute anomalie provoque un arrêt immédiat (code non nul) identifiant l'étape et l'écart constaté.

> **Note sur les relances en mode `stack`** — Le graphe d'orchestration laisse la session d'investigation complétée au statut `running` (phase `reporting`), si bien qu'une seconde exécution immédiate de `--mode stack` sur la même base rencontrera `HTTP 409` (`INVESTIGATION_ALREADY_RUNNING`) à l'étape 4 ; réinitialisez ou purgez la session concernée avant de relancer le test en mode `stack`.

---

## 9. Tests & Assurance Qualité

Le projet applique une politique stricte de qualité de code avec typage intégral et suite de tests exhaustive :

```bash
# Exécution de l'intégralité de la suite de tests (871 tests unitaires et d'intégration)
pytest backend/tests

# Analyse statique et respect des conventions (Zéro avertissement toléré)
ruff check backend

# Vérification du formatage du code
ruff format --check backend
```

---

## 10. Pipeline CI/CD & Registre de Conteneurs (GitHub Actions + GHCR)

Le workflow [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) automatise la validation continue sur `push` / `pull_request` (`main`, `develop`) et publie les images Docker sur **GitHub Container Registry (`ghcr.io`)** à chaque `push` réussi sur `main` :

- **`backend-ci`** : `uv sync --frozen`, `ruff check`, `bash -n backend/docker/entrypoint-api.sh` et `pytest` (avec `ruff format --check` en alerte informative).
- **`frontend-ci`** : `npm ci`, `npm run typecheck`, `npm run lint` et `npm run build` (avec `format` et `vitest` en alerte informative tant que l'encodage UTF-8 des mocks n'est pas aligné).
- **`compose-validate`** : validation de `backend/docker-compose.yml` (y compris `--profile analysis`) à partir de `backend/.env.example`.
- **`docker-build-api`** & **`docker-build-worker`** : déclenchés uniquement après succès de `backend-ci` et `compose-validate`. Sur `push` vers `main`, les images sont poussées avec les tags `latest` et `sha-<commit>` vers :
  - `ghcr.io/<owner>/iryx-api`
  - `ghcr.io/<owner>/iryx-worker`

### Prérequis GitHub Actions pour `iryx-worker`
`Dockerfile.worker` vérifie au build la présence et l'empreinte SHA-256 de `backend/docker/symbols/windows.zip` (`231d69735b9a5482b16bdbf1ec356e0a95574c44079e68dfb02ebddb34d55f3e`), fichier ignoré par Git.

- **Sans le secret `VOLATILITY_SYMBOLS_URL`** : le job `docker-build-worker` est ignoré avec un avertissement (`skip=true`) sur `pull_request`, sur les `push` hors `main` (ex. `develop`) et sur `workflow_dispatch` hors `main`. Sur un `push` vers `main`, le job échoue volontairement pour empêcher toute publication incomplète sur GHCR.
- **Avec le secret `VOLATILITY_SYMBOLS_URL`** : le runner télécharge `windows.zip` (mis en cache par `VOLATILITY_SYMBOLS_SHA256`), vérifie son SHA-256, puis construit (et pousse sur `main`) `ghcr.io/<owner>/iryx-worker`.

Pour activer `docker-build-worker` en CI, ajoutez le secret de dépôt dans **Settings → Secrets and variables → Actions** :

1. Récupérez l'archive `windows.zip` des tables de symboles ISF Volatility 3 et vérifiez son empreinte localement :
   ```bash
   sha256sum windows.zip
   # Attendu : 231d69735b9a5482b16bdbf1ec356e0a95574c44079e68dfb02ebddb34d55f3e
   ```
   *(Sous PowerShell : `Get-FileHash -Algorithm SHA256 windows.zip`.)*
2. Hébergez l'archive en HTTPS (par exemple en asset d'une GitHub Release ou sur un stockage objet accessible par le runner CI).
3. Créez le secret **`VOLATILITY_SYMBOLS_URL`** contenant l'URL directe de téléchargement de `windows.zip`.

---

## 11. Décisions d'Architecture Formelles (ADR)

Les choix techniques majeurs sont documentés et arbitrés sous forme d'ADR (*Architecture Decision Records*) dans le dossier [`docs/adr/`](docs/adr/) :

- [ADR-0001 : Monolithe modulaire et workers pour le MVP](docs/adr/ADR-0001-monolithe-modulaire-et-workers.md)
- [ADR-0002 : PostgreSQL plutôt que SQLite par dossier](docs/adr/ADR-0002-postgresql-plutot-que-sqlite.md)
- [ADR-0003 : Client LLM unique compatible OpenAI](docs/adr/ADR-0003-client-llm-unique-compatible-openai.md)
- [ADR-0004 : Formats de rapport Markdown et JSON scellés](docs/adr/ADR-0004-formats-rapport-markdown-json-scelles.md)
- [ADR-0005 : Téléversement en streaming et taille maximale des preuves](docs/adr/ADR-0005-televersement-streaming-et-taille-max-preuves.md)
- [ADR-0006 : Cycle de vie et expiration des jetons JWT](docs/adr/ADR-0006-cycle-de-vie-et-expiration-jetons-jwt.md)
- [ADR-0007 : Persistance transactionnelle d'état LangGraph via Checkpointer PostgreSQL](docs/adr/ADR-0007-persistance-etat-langgraph-checkpointer-postgresql.md)
- [ADR-0008 : Protocole et cadence de polling HTTP avec en-tête Retry-After](docs/adr/ADR-0008-protocole-et-cadence-polling-http-retry-after.md)
- [ADR-0009 : Mise à jour hors ligne des symboles Volatility 3](docs/adr/ADR-0009-mise-a-jour-hors-ligne-symboles-volatility-3.md)
- [ADR-0010 : Politique de rétention locale des preuves](docs/adr/ADR-0010-politique-retention-locale-preuves-mvp.md)
- [ADR-0011 : Transport de l'authentification et gestion de session sans état](docs/adr/ADR-0011-transport-authentification.md)

---

## 12. Licence & Propriété Intellectuelle

IRYX est développé dans le respect des standards de sécurité et de confidentialité forensique. Tous droits réservés. Consulter les mentions contractuelles de votre organisation pour les conditions d'exploitation et de distribution.
