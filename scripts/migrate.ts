import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

async function main() {
  if (!process.env.DATABASE_URL) {
    const envPath = path.resolve(process.cwd(), ".env.local");
    if (fs.existsSync(envPath)) {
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
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run migrations");
  }

  const isLocal =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  });
  const migrationsDir = path.resolve(process.cwd(), "db/migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);

    for (const file of files) {
      const existing = await client.query(
        "SELECT 1 FROM schema_migrations WHERE filename = $1",
        [file],
      );
      if (existing.rowCount && existing.rowCount > 0) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1)",
          [file],
        );
        await client.query("COMMIT");
        console.log(`Applied migration: ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    const skillGraphPath = path.resolve(process.cwd(), "src/curriculum/skill-graph.json");
    if (fs.existsSync(skillGraphPath)) {
      const nodes = JSON.parse(fs.readFileSync(skillGraphPath, "utf8")) as Array<{
        id: string;
        domain_tag: string;
        track: string;
        rung: number;
        prerequisite_ids: string[];
        difficulty_band: number;
        evaluator_type: string;
        min_operand: number | null;
        max_operand: number | null;
        vocab_hints: string[];
      }>;
      for (const n of nodes) {
        await client.query(
          `INSERT INTO skill_nodes (
            id, domain_tag, track, rung, prerequisite_ids,
            difficulty_band, evaluator_type, min_operand, max_operand, vocab_hints
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
          ON CONFLICT (id) DO UPDATE SET
            domain_tag = EXCLUDED.domain_tag,
            track = EXCLUDED.track,
            rung = EXCLUDED.rung,
            prerequisite_ids = EXCLUDED.prerequisite_ids,
            difficulty_band = EXCLUDED.difficulty_band,
            evaluator_type = EXCLUDED.evaluator_type,
            min_operand = EXCLUDED.min_operand,
            max_operand = EXCLUDED.max_operand,
            vocab_hints = EXCLUDED.vocab_hints`,
          [
            n.id,
            n.domain_tag,
            n.track,
            n.rung,
            n.prerequisite_ids,
            n.difficulty_band,
            n.evaluator_type,
            n.min_operand,
            n.max_operand,
            n.vocab_hints,
          ],
        );
      }
      console.log(`Synced ${nodes.length} skill_nodes.`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
