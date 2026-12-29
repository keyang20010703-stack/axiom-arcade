# AXIOM ARCADE — Year 7–9 Math Esports Arena

**Live Public Site:** https://axiom-arcade.loud-eals-v48.workers.dev  
**GitHub Repository:** https://github.com/keyang20010703-stack/axiom-arcade

A 100% English, multi-game roguelite mathematics web platform designed for Year 7–9 secondary classrooms. One shared question bank powers three distinct games with zero split-attention pacing, live leaderboards, and a full Teacher Admin Portal backed by Cloudflare Workers + D1 SQLite.

> **For AI Assistants:** Read [AGENTS.md](./AGENTS.md) first for architecture rules, game loop conventions, and exact build/deploy commands.

## Included Games
1. **Citadel Siege** — Tactical Tower Defense (`Prep Math Charge` → `Build & Upgrade 4 Turrets` → `Auto-Battle Waves` + `Time-Freeze Overdrive EMP`).
2. **Dungeon Blitz** — Turn-Based Roguelike Boss Arena (3 Cyber Heroes, Speed Crit Bonus, Ultimate Skills, 8 Roguelike 3-Choose-1 Perks, Named Bosses every 5 floors).
3. **HyperCalc** — Manual-Control Space Shooter (`Warp Reload Math` → `Ship Tech Upgrade Hangar` → `16–20s Manual WASD/Mouse/Touch Combat` + Dreadnought Bosses).

## Teacher Admin Portal
Click **Teacher Admin** in the top navigation bar.
- **Default PIN:** `2026` (changeable anytime under **Classroom Control**)
- Lock class to a single game or allow Free Arcade switching
- Toggle Classroom Pace (`Relaxed`, `Standard`, `Blitz`) and active Year Levels / Topics
- Add/edit/duplicate/toggle MCQ & Typed Answer questions with KaTeX formula preview, image diagram uploads, and CSV import/export
- Moderate student nicknames, export class reports, and inspect **Hardest Questions Radar**

## Development & Deployment
```bash
# Install all packages (root, server, client)
npm run install:all

# Run locally (Express API on :3050 + Vite dev server on :5173)
npm run dev

# Build production frontend bundle
npm run build

# Deploy live updates to Cloudflare Workers + D1
npm run deploy
```
