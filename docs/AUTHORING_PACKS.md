# Authoring New Subject Packs

DeepTutor Quest is designed as a modular **Grades 1–12** template. You can add a new subject pack—such as **Spanish I**, **AP Biology**, or **SAT Math**—in **1 file + 1 line**.

## 1. Create Your Pack File (1 file)

Add a new file in `src/curriculum/packs/<pack-id>.ts` that exports a `CurriculumPack` definition with your skill nodes, grade range, and metadata:

```ts
// src/curriculum/packs/sat-math.ts
import type { SkillNode } from "@/lib/types";

export const SAT_MATH_NODES: SkillNode[] = [
  {
    id: "sat_linear_systems",
    title: "Linear Systems & Word Problems",
    mission: "Solve paired linear equations from realistic rate and cost scenarios.",
    domain_tag: "math",
    track: "A",
    rung: 1,
    prerequisite_ids: [],
    difficulty_band: 3,
    evaluator_type: "deterministic",
    min_operand: -20,
    max_operand: 20,
    vocab_hints: ["system of equations", "substitution", "elimination"],
    pack_id: "sat_math",
    grade_min: 9,
    grade_max: 12,
  },
];
```

## 2. Register Your Pack (1 line)

Import and append your pack's nodes in `src/curriculum/registry.ts`:

```ts
import { SAT_MATH_NODES } from "./packs/sat-math";

export const ALL_PACKS = [
  // ...existing packs
  { id: "sat_math", label: "SAT Math", nodes: SAT_MATH_NODES },
];
```

## 3. Sync to Postgres

Run the migration script so the new `skill_nodes` rows (including `pack_id`, `grade_min`, and `grade_max`) are upserted into your database:

```bash
npm run db:migrate
```

## Best Practices

- **IDs:** Prefix every node `id` with your pack id (e.g., `sat_`, `bio_`, `esp_`) to avoid collisions.
- **Grade Filtering:** Always set `grade_min` and `grade_max` accurately so students only see age-appropriate quests.
- **Prerequisites:** Reference existing node IDs in `prerequisite_ids` only if those nodes are already registered in `src/curriculum/registry.ts`.
- **Verification:** Run `npm test` after adding a pack to ensure schema and generator property tests pass.
