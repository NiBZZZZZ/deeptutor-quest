# DeepTutor Quest — Universal Grades 1–12 Template v1

An adaptive, child-safe mastery tutor web app for **Grades 1–12** across **Math, Logic, Science, Engineering, Rhetoric & AI Literacy**. Built with Next.js 15, Supabase (Auth + Postgres), Google Gemini, and Vercel.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FNiBZZZZZ%2Fdeeptutor-quest)

## What's Inside (v1)

- **69 Adaptive Quests** across **4 Grade Bands** (`G1–2`, `G3–5`, `G6–8`, `G9–12`) synced from `src/curriculum/registry.ts`.
- **3 Experience Skins:**
  - **Early Reader** (G1–2): larger targets, optional auto read-aloud, simplified prompts.
  - **Explorer** (G3–5): story campaigns, trophies, field missions, and playful quests.
  - **Studio Lab** (G6–12): focused, distraction-free mastery workspace with cleaner typography and transcript privacy controls.
- **Symbolic Math Engine:** Deterministic grading for algebraic equivalence, simplified/factored forms, coordinates, inequalities, and solution sets—plus Track B rubric-graded reading, rhetoric, debate & P4C reasoning.
- **Hands-On Interactive Labs:**
  - *Spatial & CS:* 3D Cube Fold & Tumbling Die, Binary Beacon & Parity Glitch Hunter, Toggle-Switch Railway, Hazard Radar Grid, Sensor Bot Lab, Logic Gate Switchboard (`AND`/`OR`/`NOT`), Code Trace Debugger.
  - *Data & Real-World:* Trust Arena, Fair-Test Variable Lab, Fermi Estimation Arena, Sneaky Chart Lab, Price-Trap Arena, Bottleneck Pipe Lab, Coordinate Plotter, Data Distribution Lab.
  - *Rhetoric, Philosophy & AI Literacy:* The If-Machine, Mini-Debate Arena, Sticky Fallacy Spotter, AI Hallucination Hunter, Scam & Dark Pattern Shield.
- **Parent Governance & Printable Portfolio Reports (`/parent` & `/parent/report`):**
  - Multi-kid profile management with **Grade Band**, **Experience Skin**, **Auto Read-Aloud**, and **Transcript Privacy** (`Full`, `Summary Only`, `Opt-In`).
  - 60-second **Learning Pulse** with Unassisted vs. Hint-Assisted Accuracy, Confidence Calibration, daily time limits, and hard monthly API spend caps.
  - **Print-ready Progress Report & Homeschool Portfolio** with 1-click **Print / Save PDF** and **Download CSV**.

## 5-Minute Setup ("Use this template")

1. **Create your copy:** Click **Use this template → Create a new repository** on GitHub (or use the **Deploy with Vercel** button above).
2. **Create a free Supabase project:** At [supabase.com](https://supabase.com), create a new project and grab:
   - `DATABASE_URL` — use the **Transaction Pooler (`:6543`)** connection string for serverless stability.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. **Get a Gemini API key:** Create a key in [Google AI Studio](https://aistudio.google.com/api-keys) (`GEMINI_API_KEY`). Optionally add `DEEPGRAM_API_KEY` for batch voice transcription.
4. **Configure local env, migrate & optionally seed demo profiles:**
   ```bash
   cp .env.example .env.local
   # Fill in DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, GEMINI_API_KEY
   npm install
   npm run db:migrate
   npm run db:seed # optional: creates G2 Explorer & G10 Studio Lab demo profiles (PIN: 1234)
   npm run dev
   ```
5. **Deploy to Vercel:** Import your repo in [vercel.com](https://vercel.com), add the same environment variables in **Production** (keep `DEV_BYPASS_AUTH=false`), and deploy.
6. **First sign-in:** Open `/parent`, create the single parent account, add your student profiles + 4-digit PINs, and use **Pair & Switch** on each student's device.

## Adding New Subject Packs

See [docs/AUTHORING_PACKS.md](docs/AUTHORING_PACKS.md) to add a new subject pack (Spanish I, AP Bio, SAT Math, etc.) in **1 file + 1 line**.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Next.js dev server |
| `npm run db:migrate` | Apply SQL migrations in `db/migrations/` and sync all 69 `skill_nodes` |
| `npm run db:seed` | Seed 2 guarded demo profiles (aborts if child profiles already exist; pass `--force` to override) |
| `npm test` | Run Vitest unit & generator property tests |
| `npm run lint` | Run ESLint |
| `npm run build` | Build the production Next.js app |

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Database & Auth:** Supabase Postgres (`pg` transaction pooler) + Supabase SSR Auth
- **AI:** Google Gemini (`@google/genai`) with structured JSON outputs + spend circuit breakers
- **Testing:** Vitest
