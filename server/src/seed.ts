import { readFile } from "node:fs/promises";
import { hashPassword } from "./auth.ts";
import { connect } from "./db.ts";
import { migrate } from "./migrate.ts";

interface Seed {
  people: { id: string; name: string; lat: number; lng: number }[];
  offers: { ownerId: string; title: string; quantity: string; description: string; wants: string; kind: string }[];
}

if (process.env.NODE_ENV === "production") throw new Error("The sample data is for local development only.");
const { people, offers }: Seed = JSON.parse(await readFile(new URL("../../web/src/sample.json", import.meta.url), "utf8"));
const db = connect();
await migrate(db);
if ((await db.query("SELECT 1 FROM users LIMIT 1")).rowCount) throw new Error("The database already has users, so nothing was added.");
const hash = await hashPassword("garden-share-demo");
const ids = new Map<string, string>();
for (const p of people) {
  const { rows } = await db.query<{ id: string }>("INSERT INTO users (email, name, password_hash, lat, lng) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [`${p.name.toLowerCase()}@example.com`, p.name, hash, p.lat, p.lng]);
  ids.set(p.id, rows[0]!.id);
}
for (const o of offers) await db.query("INSERT INTO offers (owner_id, title, quantity, description, wants, kind) VALUES ($1, $2, $3, $4, $5, $6)", [ids.get(o.ownerId), o.title, o.quantity, o.description, o.wants, o.kind]);
await db.end();
console.log("Added sample data. Sign in as jon@example.com with the password garden-share-demo.");
