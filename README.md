# DeepTutor Quest

An adaptive, child-safe mastery tutor web app for kids (ages 7–11) across **Math, Logic, Science, Engineering, Rhetoric & AI Literacy**. Built with Next.js 15, Supabase (Auth + Postgres), Google Gemini, and Vercel.

## Features

- **50 Adaptive Quests** across Track A (deterministic SVG/DOM generators with 500-seed property tests) and Track B (scaffolded reading, rhetoric, debate & P4C reasoning).
- **Hands-On Interactive Labs:**
  - *Spatial & CS:* 3D Cube Fold & Tumbling Die, Binary Beacon & Parity Glitch Hunter, Toggle-Switch Railway, Hazard Radar Grid (mini-Minesweeper), Sensor Bot Lab (loops & wall sensors), Logic Gate Switchboard (`AND`/`OR`/`NOT`).
  - *Simulations & Real-World:* Trust Arena (iterated coin-sharing game theory), Fair-Test Variable Lab, Fermi Estimation Arena, Sneaky Chart Lab, Price-Trap Arena, Bottleneck Pipe Lab, Mech Loadout Forge, Raid Scheduler.
  - *Rhetoric, Philosophy & AI Literacy:* The If-Machine (P4C Concept-Line dilemmas), Mini-Debate Arena (Steelman Gate + Imaginary Disagreer), Sticky Fallacy Spotter, AI Hallucination Hunter, Scam & Dark Pattern Shield.
- **Retention & Engagement (Zero Cheap Dopamine):**
  - Expanding spaced Shield Recharges (`1 → 3 → 7 → 14 → 30` days).
  - Multi-day serialized **Story Campaigns** matched to each kid's theme.
  - **Blind Mixed Gauntlet** (3 mystery trials from different domains, no hints).
  - **Kid-Made Puzzle Studio** (kids author Balance-Scale, Robot Maze, or Sneaky Claim traps for siblings or parents).
  - **Tricks I Beat** trophy case turning conquered error patterns into collectible badges.
- **Parent Dashboard (`/parent`):**
  - Accessible from any web browser without interrupting kids' devices.
  - 60-second **Learning Pulse** with Unassisted vs. Hint-Assisted Accuracy, Confidence Calibration, Stump-the-Parent challenges, and 15-second "Play the Fool" dinner scripts.
  - Multi-kid profiles, device-paired 4-digit PIN auth, daily time caps, and hard monthly API spend limits.

## 5-Minute Setup ("Use this template")

1. **Create your copy:** Click **Use this template → Create a new repository** on GitHub.
2. **Create a free Supabase project:** At [supabase.com](https://supabase.com), create a new project and grab:
   - `DATABASE_URL` — use the **Transaction Pooler (`:6543`)** connection string for serverless stability.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. **Get a Gemini API key:** Create a key in [Google AI Studio](https://aistudio.google.com/api-keys) (`GEMINI_API_KEY`). Optionally add `DEEPGRAM_API_KEY` for batch voice transcription.
4. **Configure local env & run migrations:**
   ```bash
   cp .env.example .env.local
   # Fill in DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, GEMINI_API_KEY
   npm install
   npm run db:migrate
   npm run dev
   ```
5. **Deploy to Vercel:** Import your new GitHub repo in [vercel.com](https://vercel.com), add the same environment variables in **Production** (keep `DEV_BYPASS_AUTH=false`), and deploy.
6. **First sign-in:** Open `/parent`, create the single parent account, add your child profiles + 4-digit PINs, and use **Pair & Switch** on each kid's device.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Next.js dev server |
| `npm run db:migrate` | Apply SQL migrations in `db/migrations/` and sync all 50 `skill_nodes` |
| `npm test` | Run Vitest unit & 500-seed generator property tests |
| `npm run lint` | Run ESLint |
| `npm run build` | Build the production Next.js app |

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Database & Auth:** Supabase Postgres (`pg` transaction pooler) + Supabase SSR Auth
- **AI:** Google Gemini (`@google/genai`) with structured JSON outputs + spend circuit breakers
- **Testing:** Vitest
