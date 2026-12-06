# KPSI Adventure

KPSI Adventure is an expandable web game portal styled as a modern adventure expedition, launching with three original playable arcade games and a live, login-free cloud Global Leaderboard powered by Firebase Firestore. Its modular game catalog and pluggable marking-scheme engine make it effortless to add new games and tune point-scoring rules whenever you expand the lineup.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> **Confirmed Choices from Clarification**
> - **Launch Lineup**: Three playable arcade starters — **Kelu Adventure** (banana-themed expedition runner), **Sachin's Drive** (highway road-trip racer to Chandigarh), and **Hanish Trees** (living grove guardian & combo builder) — paired with open modular slots for future games.
> - **Visual Direction**: **Adventure Expedition** aesthetic using deep slate canvases, burnished brass gold accents, crisp ivory typography, and illustrated game key art.
> - **Competitive Ranking**: **Overall KPSI Total Points** combined leaderboard alongside **Per-Game Top Score** leaderboards.
> - **Zero-Login Cloud Identity**: Player callsigns and scores persist directly in a free **Firebase Firestore** cloud database with no login or password barrier.
>
> **Action Required on Approval**: When you proceed, you will be prompted once to approve provisioning the free-tier Firebase Firestore database so live global leaderboards and cloud-saved player names work across all devices.

---

## 1. Overview & Core Concept

- **What It Does**: KPSI Adventure acts as a curated expedition hub ("Basecamp") where players pick a callsign, launch directly into full-viewport 60fps arcade games, earn KPSI Adventure Points, and climb both per-game and overall global rankings in real time.
- **Target Audience / Persona**: Competitive casual players, friends, and community members who want instant click-and-play arcade sessions with meaningful global competition and zero signup friction.
- **Key Value**: Combines instant browser playability, real cloud-persisted competitive rankings, and a clean registry-driven architecture so new games and custom marking schemes can be plugged in later without rewriting the portal or leaderboard.

### The Launch Game Trio (3 Distinct Genres)

1. **Kelu Adventure** *(Jungle Canopy Banana Runner)*
   - Dash and leap as **Kelu** across elevated jungle branches and mossy stone ruins, collecting golden bananas to stack combo multipliers while dodging spiky durian traps, crumbling platforms, and patrolling macaques.
   - Features coyote time, jump buffering, squash-and-stretch physics, and a **Golden Peel Dash** surge unlocked at combo streaks.
2. **Sachin's Drive** *(NH-44 Highway Sprint to Chandigarh)*
   - Pilot a stylized road-trip car racing north toward **Chandigarh** across multi-lane highway traffic (painted highway trucks, auto-rickshaws, touring buses, and toll dividers).
   - Collect roadside dhaba chai boosts for temporary turbo slipstreams and clear iconic route checkpoints (*Delhi Outskirts → Panipat → Karnal → Ambala → Chandigarh Sector 17*) for escalating checkpoint bonuses and distance points.
3. **Hanish Trees** *(Sacred Grove Guardian & Combo Juggler)*
   - Tend and defend a sunlit terraced hillside filled with expressive living trees all named **Hanish** (*Sprout Hanish, Tall Hanish, Wise Hanish, Golden Hanish*).
   - Catch drifting sunlight orbs and rainclouds to grow each Hanish through stages, intercept mischievous wood-beetles and gust fronts before they topple a tree, and trigger synchronized **Hanish Bloom** harvests for high-value chain combos.

### Extensible Future Slots & Pluggable Marking Schemes

- Alongside the three launch games, the expedition catalog renders clean reserved slots representing upcoming expeditions ready for future titles.
- Every game routes its raw run metrics (bananas/combos, km/checkpoints, blooms/trees grown) through a modular **Marking Scheme adapter** that calculates official **KPSI Adventure Points** — displayed transparently in the **Scoring Rules** view and easily replaceable once you finalize your custom point formulas.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Arrival at Basecamp**: The user lands on a full-bleed atmospheric Adventure Expedition hero featuring the **KPSI Adventure** title, a live top-3 Global Champions spotlight, and a single primary CTA (`Start Playing`) alongside quick access to the Global Leaderboard.
2. **Zero-Login Callsign Registration**: Players can set their expedition callsign and choose an emblem either from the top bar action button or automatically right before their first cloud score submission. A durable browser player token links their device to their Firestore player document so their name and career points persist automatically without passwords or OAuth.
3. **Launching a Full-Viewport Game**: Clicking any playable game transitions seamlessly out of the portal chrome into a dedicated full-viewport **Game Shell**:
   - **Title Screen**: Custom illustrated key art or live animated scene backdrop, bespoke SVG title lockup, single flat control-hint line, and a primary `Start Game` action (`Enter` / `Space` / click).
   - **Active Play**: Isolated 60fps `<canvas>` simulation with ≥85% unobstructed playfield, non-blocking perimeter HUD (`pointer-events: none`), tabular numeric counters, and synthesized Web Audio sound effects with an instant mute toggle.
   - **Pause & Game Over Modal**: Displays raw run breakdown, converted KPSI Adventure Points, automatic cloud submission status (with instant callsign entry if not yet named), personal best comparison, `Play Again` (instant zero-reload reset), and `Return to Basecamp`.
4. **Global Leaderboard Exploration**: Dedicated leaderboard view with segmented tabs for **Overall KPSI Points** plus each individual game (**Kelu Adventure**, **Sachin's Drive**, **Hanish Trees**), real-time cloud updates, podium highlighting for top 3 ranks, search/filter by player callsign, and automatic highlighting of the active player's row.

### Visual Identity & Theme

- **Aesthetic Direction**: Modern Adventure Expedition — tactile cartographic elegance rather than generic neon arcade tropes. Crisp dark slate surfaces, burnished brass gold focus points, warm archival ivory lettering, and bespoke illustrated key art for each expedition.
- **Color Palette & Mood (60-30-10 Budget)**:
  - *60% Dominant Canvas*: `--background: #0E141B` (Deep Expedition Slate) with subtle cartographic elevation contour accents.
  - *30% Structural Surfaces*: `--surface: #16202B` (Basecamp Slate), `--surface-elevated: #1E2B39` (Ledger Panel), `--border: rgba(244, 239, 230, 0.10)` hairline rules, `--foreground: #F4EFE6` (Archival Ivory), `--muted-foreground: #96A6B8` (Slate Mist).
  - *10% Accent & Semantic Cues*: `--primary: #D4A24C` (Burnished Brass Gold) for primary CTAs, active tabs, and rank #1 highlights; `--accent-emerald: #2FB37B` for confirmed cloud saves & positive deltas; `--accent-crimson: #D95D48` for hazards & errors (always paired with text/icon labels, never hue-only).
- **Typography & Hierarchy (2+1 Font System)**:
  - *Display & Brand*: `Fraunces` (expressive editorial expedition serif for the brand wordmark, hero title, and section headers; `text-wrap: balance` to avoid orphan words).
  - *Body & Interface*: `Plus Jakarta Sans` (clean, legible geometric sans for rules, descriptions, and controls; single-line labels with `whitespace-nowrap`).
  - *Scores, Ranks & Timers*: `JetBrains Mono` with `font-variant-numeric: tabular-nums` across all leaderboard tables and in-game HUDs.
- **Component Styling & Layout**:
  - **Top Bar Contract**: Strict single-row 3-zone header — `KPSI Adventure` wordmark on the left, 3 clean text links (`Expeditions`, `Leaderboard`, `Scoring Rules`) in the center, and 1 primary callsign action button on the right.
  - **Zero-Pill Discipline**: Unboxed metadata separated by typographic dots (`Arcade Runner · Solo · Best 1,840 pts`), single-level elevation, hairline borders instead of nested cards, and zero decorative pulsing dots or code-comment headings.
  - **Generated Art Assets**: Four bespoke illustrations (Hero Expedition Atlas + custom 4:3 key art for *Kelu Adventure*, *Sachin's Drive*, and *Hanish Trees*) generated via `generate_image` with resilient styled SVG fallbacks.

### Interactive Feedback & Motion

- Routine UI hover and tab transitions settle within `<= 200ms` using compositor-only `transform` and `opacity` properties, respecting `prefers-reduced-motion`.
- In-game arcade juice includes synthesized Web Audio cues (banana chime, turbo shift, engine hum, bloom chord, collision thud), brief hitstop on heavy impacts, decaying screen shake, and pooled canvas particle bursts.
- Explicit loading skeletons, empty-leaderboard invitations, and clear offline/error recovery states whenever cloud data syncs.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Login-Free Cloud Persistence via Firebase Firestore + Browser Player Token**
  - *Chosen Approach*: Store every player's callsign, emblem, and cumulative stats in a public cloud Firestore collection (`players/{playerId}`) paired with immutable score records (`scores/{scoreId}`), linking returning visitors via a locally stored random `playerId` without any sign-in modal.
  - *Why*: Directly fulfills the requirement for a free cloud global leaderboard with zero authentication friction while still preserving player names and career totals in the cloud database.
  - *Alternatives Considered*: Requiring Google/Email login (rejected per explicit "no authentication system" requirement); `localStorage`-only leaderboards (rejected because competitive rankings must be global across devices).

- **Decision 2: Registry-Driven Game Catalog & Pluggable Marking Schemes**
  - *Chosen Approach*: Define every game via a unified descriptor contract (metadata, cover asset, launch component, and a pure `calculateKpsiPoints(rawStats)` marking-scheme function).
  - *Why*: Lets you add Games 4, 5, 6+ or overhaul how points are awarded across all games later in one central place without modifying the hub UI, game shell, or leaderboard sync logic.
  - *Alternatives Considered*: Hardcoding scoring formulas inside each game canvas loop (rejected because future marking-scheme changes would require digging into every game's physics code).

- **Decision 3: Three Contrasting 60fps Canvas Arcade Genres**
  - *Chosen Approach*: Build a side-scrolling canopy runner (*Kelu Adventure*), a top-down highway road-trip racer (*Sachin's Drive*), and an interactive grove-defense combo juggler (*Hanish Trees*).
  - *Why*: Maximizes replayability and showcases how diverse game mechanics feed cleanly into one unified KPSI Adventure Points economy.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### System & Component Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                           KPSI Adventure SPA                               │
│                                                                            │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                     Portal Shell (Basecamp Mode)                     │  │
│  │  ┌──────────────┐   ┌───────────────────────┐   ┌─────────────────┐  │  │
│  │  │  3-Zone Top  │   │  Active View Router   │   │ Callsign Modal  │  │  │
│  │  │     Bar      │   │  • Expeditions Hub    │   │ (Set / Switch   │  │  │
│  │  │              │   │  • Global Leaderboard │   │  Cloud Profile) │  │  │
│  │  │              │   │  • Scoring Rules      │   │                 │  │  │
│  │  └──────────────┘   └───────────┬───────────┘   └────────┬────────┘  │  │
│  └─────────────────────────────────┼────────────────────────┼───────────┘  │
│                                    │ Launch Game            │              │
│                                    ▼                        │              │
│  ┌──────────────────────────────────────────────────────────┼───────────┐  │
│  │               Full-Viewport Game Shell                   │           │  │
│  │  [Title Screen] ──► [Isolated 60fps Canvas] ──► [Pause / Game Over]  │  │
│  │    • Kelu Adventure   • Sachin's Drive   • Hanish Trees              │  │
│  │    • Web Audio Synth Engine (Mute Toggle)                            │  │
│  └─────────────────────────────┬────────────────────────────────────────┘  │
│                                │ Raw Run Stats                             │
│                                ▼                                           │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │        Game Registry & Pluggable Marking Scheme Engine               │  │
│  │   Converts raw game stats ──► Official KPSI Adventure Points         │  │
│  └─────────────────────────────┬────────────────────────────────────────┘  │
└────────────────────────────────┼───────────────────────────────────────────┘
                                 │ Validated Atomic Batched Writes / Live Queries
                                 ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                   Firebase Firestore (Free Spark Tier)                     │
│  ┌──────────────────────────────┐     ┌─────────────────────────────────┐  │
│  │  Collection: players         │     │  Collection: scores             │  │
│  │  • playerId (doc ID)         │     │  • scoreId (doc ID)             │  │
│  │  • displayName, emblem       │     │  • playerId, displayName, emblem│  │
│  │  • totalPoints, gamesPlayed  │     │  • gameId, rawScore, kpsiPoints │  │
│  │  • bestScores { gameId: pts }│     │  • summaryMetric, createdAt     │  │
│  │  • createdAt, updatedAt      │     │  (Immutable run ledger)         │  │
│  └──────────────────────────────┘     └─────────────────────────────────┘  │
│  Hardened Firestore Security Rules: strict schema keys, length bounds,     │
│  score ceilings, server-timestamp verification, zero PII stored.           │
└────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **`players/{playerId}` (Cloud Firestore)**: Represents a competitive player's global identity and overall ranking row. Stores `displayName` (2–20 chars), `emblem` (curated expedition icon key), `totalPoints` (sum of best KPSI points per game or cumulative points per active scoring mode — default: sum of each player's **best KPSI score across every game** so grinding low-effort losses can't inflate ranks over genuine high-skill mastery), `gamesPlayed`, `bestScores` (bounded map keyed by `gameId`), `createdAt`, and `updatedAt`.
- **`scores/{scoreId}` (Cloud Firestore)**: Immutable ledger of submitted runs powering per-game leaderboards and recent activity. Stores `playerId`, `displayName`, `emblem`, `gameId`, `rawScore`, `kpsiPoints`, `summaryMetric` (e.g., `"42 Bananas · 5x"`, `"68 km · Ambala"`, `"9 Hanish · 14 Blooms"`), and `createdAt`.
- **Client State**:
  - `playerProfile`: Loaded via saved `playerId` in `localStorage` and hydrated from Firestore; allows seamless renaming or switching profiles while keeping cloud rankings synchronized.
  - `activeView`: `'hub' | 'leaderboard' | 'rules'` when in Basecamp, or `activeGameId` when in Full-Viewport Game Shell.
  - `audioMuted`: Persisted user preference controlling the shared procedural Web Audio synthesizer.

### Interactive Component & State Mapping

- **Expeditions Hub**: Filterable by status (`All`, `Playable`, `Upcoming Slots`) + live player rank ribbon + clickable game cards launching the Game Shell + quick preview of the top global champion for each game.
- **Full-Viewport Game Shell**: Clean state machine (`TITLE` → `PLAYING` → `PAUSED` → `GAME_OVER`) hosting an isolated `<canvas>` ref so React state never disrupts the 60fps `requestAnimationFrame` loop (`Math.min(rawDt, 0.05)` clamped delta time, held vs. edge-triggered inputs, window blur key clearing).
- **Cloud Score Submission Flow**: On `GAME_OVER`, the Marking Scheme calculates `kpsiPoints`; if the player already has a callsign, the score submits automatically to Firestore via an atomic batch (`scores` create + `players` best-score & `totalPoints` update) with clear success/error feedback and retry action; if unnamed, an inline 1-field callsign prompt saves their profile and submits immediately.
- **Global Leaderboard**: Subscribes to live Firestore queries (`orderBy('totalPoints', 'desc')` for Overall KPSI Points, and `where('gameId', '==', selectedGame)` + `orderBy('kpsiPoints', 'desc')` for each game), with real-time search filtering by callsign, rank medals for top 3, and personal-rank highlight.
- **Scoring Rules View**: Dynamically reads each game's registered Marking Scheme rules so players always see transparent point calculations — and future updates to the registry automatically update this page.

### Cloud Security & Integrity Strategy

- Even without user login, Firestore security rules enforce strict schema integrity: explicit `hasAll`/`hasOnly` field allowlists, regex-validated document IDs, callsign length bounds (2–20 chars), numeric score ceilings to deter trivial payload spoofing, `request.time` server timestamp validation, immutable `scores` documents (create/read only, no tamper updates/deletes), and zero PII storage.
- Includes startup connectivity verification and a React Error Boundary to gracefully surface Firestore quota or network issues without crashing gameplay.
