import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { z } from "zod";
import { checkPassword, DUMMY_HASH, hashPassword, hashToken, newToken, SESSION_DAYS } from "./auth.ts";
import type { Db } from "./db.ts";

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

interface User { id: string; name: string; lat: number; lng: number }

const text = (max: number) => z.string().trim().min(1).max(max);
const Id = z.string().regex(/^\d{1,18}$/);
const Login = z.object({ email: z.string().trim().max(254).pipe(z.email()), password: z.string().max(200) });
const Signup = Login.extend({
  name: text(60),
  password: z.string().min(10).max(200),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
const Kind = z.enum(["vegetable", "fruit", "animal"]);
const NewOffer = z.object({ title: text(90), quantity: text(60), description: text(1000), wants: text(200), kind: Kind });
const Search = z.object({ kind: Kind.optional(), q: z.string().trim().max(90).optional() });
const NewMessage = z.object({ body: text(1000), to: Id.optional() });

// Great-circle distance in miles between the viewer ($1, $2) and the offer's owner.
const MILES = `3959 * 2 * asin(least(1, sqrt(
  sin(radians(u.lat - $1::float8) / 2) ^ 2 +
  cos(radians($1::float8)) * cos(radians(u.lat)) * sin(radians(u.lng - $2::float8) / 2) ^ 2)))`;

export function createApp(db: Db, { secureCookies = true, authLimit = 20 } = {}) {
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: "20kb" }));

  // Browsers can't send JSON cross-site without a CORS preflight, which this API never approves.
  // Together with SameSite cookies, that blocks cross-site request forgery.
  app.use((req, _res, next) => {
    if (["POST", "PUT", "DELETE"].includes(req.method) && !req.is("application/json")) throw new HttpError(415, "Send JSON.");
    next();
  });

  const cookie = { httpOnly: true, sameSite: "lax", secure: secureCookies, path: "/" } as const;
  const readToken = (req: Request) => /(?:^|;\s*)session=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? "")?.[1];

  async function findUser(req: Request): Promise<User | null> {
    const token = readToken(req);
    if (!token) return null;
    const { rows } = await db.query<User>(
      `SELECT u.id, u.name, u.lat::float8 AS lat, u.lng::float8 AS lng
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`, [hashToken(token)]);
    return rows[0] ?? null;
  }
  async function requireUser(req: Request) {
    const user = await findUser(req);
    if (!user) throw new HttpError(401, "Sign in first.");
    return user;
  }
  async function startSession(res: Response, userId: string) {
    const token = newToken();
    await db.query("DELETE FROM sessions WHERE expires_at <= now()");
    await db.query("INSERT INTO sessions VALUES ($1, $2, now() + make_interval(days => $3))", [hashToken(token), userId, SESSION_DAYS]);
    res.cookie("session", token, { ...cookie, maxAge: SESSION_DAYS * 86_400_000 });
  }

  const slowDown = rateLimit({ windowMs: 15 * 60_000, limit: authLimit, message: { error: "Too many attempts. Try again in 15 minutes." } });

  app.get("/api/health", async (_req, res) => { await db.query("SELECT 1"); res.json({ status: "ok" }); });
  app.get("/api/me", async (req, res) => { res.json(await findUser(req)); });

  app.post("/api/signup", slowDown, async (req, res) => {
    const { email, name, password, lat, lng } = Signup.parse(req.body);
    const { rows } = await db.query<User>(
      `INSERT INTO users (email, name, password_hash, lat, lng) VALUES ($1, $2, $3, round($4::numeric, 2), round($5::numeric, 2))
       ON CONFLICT (lower(email)) DO NOTHING
       RETURNING id, name, lat::float8 AS lat, lng::float8 AS lng`,
      [email, name, await hashPassword(password), lat, lng]);
    if (!rows[0]) throw new HttpError(409, "That email already has an account.");
    await startSession(res, rows[0].id);
    res.status(201).json(rows[0]);
  });

  app.post("/api/login", slowDown, async (req, res) => {
    const { email, password } = Login.parse(req.body);
    const { rows } = await db.query<User & { password_hash: string }>(
      "SELECT id, name, lat::float8 AS lat, lng::float8 AS lng, password_hash FROM users WHERE lower(email) = lower($1)", [email]);
    const ok = await checkPassword(password, rows[0]?.password_hash ?? DUMMY_HASH);
    if (!rows[0] || !ok) throw new HttpError(401, "Wrong email or password.");
    await startSession(res, rows[0].id);
    const { password_hash: _, ...user } = rows[0];
    res.json(user);
  });

  app.post("/api/logout", async (req, res) => {
    const token = readToken(req);
    if (token) await db.query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
    res.clearCookie("session", cookie).status(204).end();
  });

  app.get("/api/offers", async (req, res) => {
    const user = await requireUser(req);
    const { kind, q } = Search.parse(req.query);
    const { rows } = await db.query(
      `SELECT o.id, o.title, o.quantity, o.description, o.wants, o.kind, o.created_at AS "createdAt",
              json_build_object('id', u.id::text, 'name', u.name, 'lat', u.lat, 'lng', u.lng) AS owner,
              round((${MILES})::numeric, 1)::float8 AS miles
         FROM offers o JOIN users u ON u.id = o.owner_id
        WHERE ($3::offer_kind IS NULL OR o.kind = $3)
          AND ($4::text IS NULL OR strpos(lower(o.title || ' ' || o.description), lower($4)) > 0)
        ORDER BY miles, o.created_at DESC, o.id DESC
        LIMIT 100`, [user.lat, user.lng, kind ?? null, q || null]);
    res.json(rows);
  });

  app.post("/api/offers", async (req, res) => {
    const user = await requireUser(req);
    const o = NewOffer.parse(req.body);
    const { rows } = await db.query(
      "INSERT INTO offers (owner_id, title, quantity, description, wants, kind) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
      [user.id, o.title, o.quantity, o.description, o.wants, o.kind]);
    res.status(201).json(rows[0]);
  });

  app.delete("/api/offers/:id", async (req, res) => {
    const user = await requireUser(req);
    const { rowCount } = await db.query("DELETE FROM offers WHERE id = $1 AND owner_id = $2", [Id.parse(req.params.id), user.id]);
    if (!rowCount) throw new HttpError(404, "You don't have an offer with that ID.");
    res.status(204).end();
  });

  app.get("/api/messages", async (req, res) => {
    const user = await requireUser(req);
    const { rows } = await db.query(
      `SELECT m.id, m.body, m.created_at AS "createdAt", m.sender_id = $1 AS mine,
              json_build_object('id', o.id::text, 'title', o.title) AS offer,
              json_build_object('id', p.id::text, 'name', p.name) AS person
         FROM messages m
         JOIN offers o ON o.id = m.offer_id
         JOIN users p ON p.id = CASE WHEN m.sender_id = $1 THEN m.receiver_id ELSE m.sender_id END
        WHERE m.sender_id = $1 OR m.receiver_id = $1
        ORDER BY m.id DESC LIMIT 200`, [user.id]);
    res.json(rows.reverse());
  });

  app.post("/api/offers/:id/messages", async (req, res) => {
    const user = await requireUser(req);
    const offerId = Id.parse(req.params.id);
    const { body, to } = NewMessage.parse(req.body);
    const { rows } = await db.query<{ owner_id: string }>("SELECT owner_id FROM offers WHERE id = $1", [offerId]);
    if (!rows[0]) throw new HttpError(404, "That offer is gone.");
    let receiver = rows[0].owner_id;
    if (receiver === user.id) {
      // Owners can only reply to people who wrote to them first.
      const asked = to && (await db.query("SELECT 1 FROM messages WHERE offer_id = $1 AND sender_id = $2 AND receiver_id = $3 LIMIT 1", [offerId, to, user.id])).rowCount;
      if (!asked) throw new HttpError(403, "You can only reply to someone who has messaged you about this offer.");
      receiver = to!;
    }
    const sent = await db.query("INSERT INTO messages (offer_id, sender_id, receiver_id, body) VALUES ($1, $2, $3, $4) RETURNING id", [offerId, user.id, receiver, body]);
    res.status(201).json(sent.rows[0]);
  });

  app.use("/api", () => { throw new HttpError(404, "Not found."); });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      res.status(400).json({ error: `Check ${issue?.path.join(".") || "your input"}: ${issue?.message}` });
      return;
    }
    const status = typeof (error as { status?: unknown })?.status === "number" ? (error as { status: number }).status : 500;
    if (status >= 500) console.error(error);
    res.status(status).json({ error: status >= 500 ? "Something went wrong. Try again." : (error as Error).message });
  });
  return app;
}
