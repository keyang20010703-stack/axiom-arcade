# AGENTS.md — AI Collaboration Guide for AXIOM ARCADE

Welcome! This repository is **AXIOM ARCADE**, a **100% English** Year 7–9 secondary mathematics web arcade built for classroom use (3 roguelite games powered by one shared question bank + live leaderboards + Teacher Admin Portal).

## Strict Product Rules
1. **100% English UI & Content**: Every student-facing label, game screen, leaderboard, button, toast, sample question, and Teacher Admin Portal screen must remain strictly in English.
2. **Zero Split-Attention Pacing**: Year 7–9 math problems require calm calculation. Never force students to dodge projectiles or manage real-time timers while solving algebra/geometry problems:
   - `CitadelSiege`: `prep_math` → `build` → `wave` (auto-battle) + time-frozen `overdrive_math`.
   - `DungeonBlitz`: pure turn-based combat (Crit speed timer is bonus-only, never punishes slow solvers).
   - `HyperCalc`: `warp_reload` (calm math) → `hangar_shop` (ship upgrades) → `combat_flight` (16–20s manual WASD/Arrows/Mouse/Touch flying).
3. **Single Source of Truth**: Keep shared seed questions in `server/seedQuestions.js` and shared math grading/profanity logic in `server/grader.js`. Both the local Express server (`server/index.js`) and the Cloudflare Worker (`worker/index.js`) import those exact modules.

## Project Structure
- `client/` — React 19 + TypeScript + Vite + KaTeX + Lucide icons frontend
  - `client/src/games/CitadelSiege.tsx` — Tower Defense (HTML5 Canvas)
  - `client/src/games/DungeonBlitz.tsx` — Roguelike RPG Boss Arena
  - `client/src/games/HyperCalc.tsx` — Manual Space Shooter + Ship Hangar (HTML5 Canvas)
  - `client/src/components/QuestionPanel.tsx` — Shared MCQ + Typed Answer + iPad Math Keypad + Diagram Lightbox
  - `client/src/components/MathText.tsx` — Character-scanning KaTeX parser (safely handles escaped `\$` currency)
  - `client/src/components/AdminPortal.tsx` — PIN-protected Teacher Admin (Classroom Control, Question Bank + CSV + Uploads, Student Roster, Class Analytics)
  - `client/src/components/Leaderboard.tsx` — Overall & Per-Game Leaderboards with Class filter
- `server/` — Local Node.js Express 5 dev/LAN backend (`server/index.js`, JSON persistence in `server/data/db.json`)
- `worker/` — Production Cloudflare Worker (`worker/index.js`) + D1 SQLite schema (`worker/schema.sql`)
- `wrangler.jsonc` — Cloudflare Workers + Static Assets + D1 binding config

## Key Commands
```bash
# Install all dependencies
npm run install:all

# Local development (Express API on :3050 + Vite HMR on :5173)
npm run dev

# Type-check & build production frontend bundle (client/dist)
npm run build

# Run single-server local production (serves client/dist + API on :3050)
npm start

# Deploy production frontend + Worker API to Cloudflare
npm run deploy
```

## Adding a New Game Mode
1. Create `client/src/games/YourGame.tsx` accepting `{ student, questions, settings, onExit, onStudentUpdated, onOpenLeaderboard }`.
2. Reuse `QuestionDeck` (`client/src/utils/mathGrader.ts`), `QuestionPanel`, `RunSummaryModal`, and `sfx`.
3. Register its `GameId` in `client/src/types.ts`, `ArcadeHub.tsx`, `Leaderboard.tsx`, `AdminPortal.tsx`, `server/index.js`, and `worker/index.js`.
4. Always run `npm run build` before committing or deploying.
