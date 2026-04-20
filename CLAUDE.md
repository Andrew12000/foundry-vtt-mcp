# DSA5 MCP Foundry Fork

## Projekt-Übersicht

Fork von `foundry-vtt-mcp` mit DSA5 (Das Schwarze Auge 5) Support, zusätzlich zu DnD5e und PF2e.

- **Fork:** https://github.com/frankyh75/foundry-vtt-mcp-dsa
- **Upstream:** https://github.com/adambdooley/foundry-vtt-mcp
- **Local base branch:** `integration` (never pushed; rebuilt from PR branches — siehe Branching-Plan in `~/.claude/plans/sleepy-launching-deer.md`)

## Architektur: SystemRegistry Pattern

Das Projekt ist ein npm-Monorepo. DSA5 ist als gleichberechtigtes System neben `dnd5e` und `pf2e` integriert — **nicht** als separater Adapter-Layer. Jedes System lebt in seinem eigenen Ordner unter `packages/mcp-server/src/systems/<system>/` und implementiert zwei Interfaces (`SystemAdapter`, `IndexBuilder`).

```
packages/
├── mcp-server/src/
│   ├── tools/              # MCP tool handlers (character, compendium, scene, …)
│   ├── data-access.ts      # Foundry bridge client
│   └── systems/
│       ├── types.ts        # SystemAdapter, IndexBuilder, SystemId
│       ├── system-registry.ts
│       ├── index-builder-registry.ts
│       ├── dnd5e/
│       ├── pf2e/
│       └── dsa5/           # adapter.ts, character-creator.ts, constants.ts,
│                           # filters.ts, filters.test.ts, index-builder.ts, index.ts
└── foundry-module/src/     # Foundry browser-context module
```

Wenn ein neues System hinzugefügt werden soll, siehe [ADDING_NEW_SYSTEMS.md](ADDING_NEW_SYSTEMS.md).

## Status

DSA5-Integration ist seit v0.6.1 ausgeliefert ([CHANGELOG.md](CHANGELOG.md)). Aktuelle Versions-Baseline: 0.7.0 (`package.json`). Laufende Arbeit auf `integration` betrifft Lint-/Typsicherheit-Cleanup und Upstream-Sync, nicht DSA5-Featurearbeit.

## DSA5 Feld-Mappings

Authoritativ in [packages/mcp-server/src/systems/dsa5/constants.ts](packages/mcp-server/src/systems/dsa5/constants.ts). Die Tabelle hier ist Quick-Reference.

### Eigenschaften (8 Attribute)

```
system.characteristics.mu.value  → MU (Mut / Courage)
system.characteristics.kl.value  → KL (Klugheit / Cleverness)
system.characteristics.in.value  → IN (Intuition)
system.characteristics.ch.value  → CH (Charisma)
system.characteristics.ff.value  → FF (Fingerfertigkeit / Dexterity)
system.characteristics.ge.value  → GE (Gewandtheit / Agility)
system.characteristics.ko.value  → KO (Konstitution / Constitution)
system.characteristics.kk.value  → KK (Körperkraft / Strength)
```

### Lebenspunkte — invertierte Logik

```
system.status.wounds.value  → aktuelle WUNDEN (nicht HP!)
system.status.wounds.max    → maximale Lebensenergie

Aktuelle HP = wounds.max - wounds.value
Neue Wunden = wounds.max - neue_HP
```

### Ressourcen, Profil, Skills

```
system.status.astralenergy.value/max  → AsP (Astralenergie)
system.status.karmaenergy.value/max   → KaP (Karmaenergie)

system.details.species.value          → Spezies (Mensch, Elf, Zwerg …)
system.details.culture.value          → Kultur
system.details.career.value           → Profession
system.details.experience.total       → Abenteuerpunkte gesamt
system.status.size.value              → Größe in cm

// Items mit type: "skill" oder "talent"
item.system.talentValue.value         → Skill-Wert
item.system.characteristic            → z.B. "MU/IN/CH" für 3-Eigenschaften-Probe
```

## Key Interfaces

Die Adapter-Interfaces (`SystemAdapter`, `IndexBuilder`, `SystemId`, `SystemCreatureIndex` und per-System creature-index types wie `DSA5CreatureIndex`) sind in [packages/mcp-server/src/systems/types.ts](packages/mcp-server/src/systems/types.ts) definiert und via [packages/mcp-server/src/systems/index.ts](packages/mcp-server/src/systems/index.ts) exportiert.

## Befehle

```bash
npm run build        # Build all workspaces
npm run lint         # ESLint across .ts/.js
npm run typecheck    # Typecheck across workspaces
npm run test         # Vitest across workspaces
npm run format       # Prettier write
```

Zum Linten beachten: zwei Autofixer produzieren ungültigen Code in diesem Repo — siehe Memory `project_eslint_broken_autofixers.md` für den disable-Workaround vor `npm run lint:fix`.

## Git-Workflow

Vollständiger branching plan: `~/.claude/plans/sleepy-launching-deer.md`.

Kurzfassung:
- `integration` — lokale Arbeitsbasis, wird aus Feature-/Chore-Branches neu aufgebaut; niemals pushen.
- `master` — upstream-kompatibel.
- `wip/*` — pushbar zum Fork für CI / PR-Reviews.
- Offene Upstream-PRs (`feature/*`, `chore/*`) nie rebasen oder force-pushen.

### Upstream Sync

```bash
git fetch upstream
# Merge upstream/master in master, dann integration neu aufbauen
```

## Einschränkungen

- Keine Breaking Changes für DnD5e oder PF2e — DSA5 ist gleichberechtigtes System, kein Override.
- System-spezifischer Code gehört in `packages/mcp-server/src/systems/<system>/`, nicht verstreut in `tools/` oder `data-access.ts`.
- Prettier via husky pre-commit ist aktiv — commits, die Formatierung verletzen, werden blockiert; `--no-verify` ist nicht erlaubt.
- Line endings: `.gitattributes` erzwingt LF; `git stash` auf Windows mit `autocrlf=true` kann das brechen — siehe Memory `project_stash_converts_line_endings.md`.

## Kontext für AI-Assistenz

Dieses Projekt ist Teil einer "Story Engine, not Rules Engine"-Vision:

- KI-unterstützte Spielleiter-Tools für Narrative, NPC-Erstellung, Weltenbau, Story-Generierung.
- Nicht: Regelautomatisierung oder Würfelersatz.

DSA5 ist ein deutsches Pen&Paper-RPG mit komplexem Regelwerk. Die MCP-Integration gibt Claude Zugriff auf Foundry-VTT-Daten.
