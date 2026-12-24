import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { hashPin } from "../src/admin/auth";

function loadEnvLocal() {
  if (process.env.DATABASE_URL) return;
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadEnvLocal();

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run seed-demo");
  }

  const force = process.argv.includes("--force");
  const isLocal =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  });

  const client = await pool.connect();
  try {
    const existingRes = await client.query<{ cnt: number }>(
      "SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'child'",
    );
    const existingCount = existingRes.rows[0]?.cnt ?? 0;

    if (existingCount > 0 && !force) {
      console.log(
        `Aborting demo seed: found ${existingCount} existing child profile(s). Pass --force to seed anyway.`,
      );
      return;
    }

    const demoPinHash = hashPin("1234");

    const profiles = [
      {
        display_name: "Sam (Demo G2)",
        avatar: "🦊",
        theme: "anime_guild",
        age_band: "7-8",
        grade_band: "g1-2",
        ux_skin: "early_reader",
        xp: 120,
        mastery: [
          { node_id: "math_add_sub_within_20", status: "mastered", streak: 4 },
          { node_id: "math_place_value_tens_ones", status: "practicing", streak: 2 },
        ],
      },
      {
        display_name: "Jordan (Demo G10)",
        avatar: "🧭",
        theme: "studio_slate",
        age_band: "9-11",
        grade_band: "g9-12",
        ux_skin: "studio",
        xp: 240,
        mastery: [
          { node_id: "alg_linear_equations", status: "mastered", streak: 4 },
          { node_id: "alg_quadratics_intro", status: "practicing", streak: 1 },
        ],
      },
    ];

    for (const p of profiles) {
      const insertRes = await client.query<{ id: string }>(
        `INSERT INTO users (
          role, pin_hash, display_name, avatar, theme, age_band, grade_band, ux_skin, xp, placement_completed_at
        ) VALUES ('child', $1, $2, $3, $4, $5, $6, $7, $8, now())
        RETURNING id`,
        [
          demoPinHash,
          p.display_name,
          p.avatar,
          p.theme,
          p.age_band,
          p.grade_band,
          p.ux_skin,
          p.xp,
        ],
      );
      const childId = insertRes.rows[0].id;

      for (const m of p.mastery) {
        await client.query(
          `INSERT INTO skill_mastery (child_id, node_id, status, streak)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (child_id, node_id) DO NOTHING`,
          [childId, m.node_id, m.status, m.streak],
        );
      }

      console.log(`Seeded demo profile: ${p.display_name} (${p.grade_band}, PIN: 1234)`);
    }

    console.log("Demo seed complete.");
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Demo seed failed:", err);
  process.exit(1);
});
