import { readdir, readFile } from "node:fs/promises";
import { connect, type Db } from "./db.ts";

const DIR = new URL("../migrations/", import.meta.url);

/** Applies new migrations in one transaction. The lock stops two servers from migrating at once. */
export async function migrate(db: Db) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(72616)");
    await client.query("CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)");
    const { rows } = await client.query<{ name: string }>("SELECT name FROM migrations");
    const done = new Set(rows.map((r) => r.name));
    for (const name of (await readdir(DIR)).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await client.query(await readFile(new URL(name, DIR), "utf8"));
      await client.query("INSERT INTO migrations VALUES ($1)", [name]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

if (import.meta.main) {
  const db = connect();
  await migrate(db);
  await db.end();
  console.log("Database is up to date.");
}
