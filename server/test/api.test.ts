import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import { createApp } from "../src/app.ts";
import { connect } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";

const url = process.env.TEST_DATABASE_URL;
if (!url || !/test/.test(new URL(url).pathname)) throw new Error("Set TEST_DATABASE_URL to a database with 'test' in its name. Its tables are emptied.");

const db = connect(url);
const server = createApp(db, { secureCookies: false, authLimit: 1000 }).listen(0);
const base = () => `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
const PASSWORD = "long-enough-password";
const chard = { title: "Chard", quantity: "4 bunches", description: "Picked today", wants: "Eggs", kind: "vegetable" };

before(() => migrate(db));
beforeEach(async () => { await db.query("TRUNCATE users RESTART IDENTITY CASCADE"); });
after(async () => { server.close(); await db.end(); });

function client() {
  let cookie = "";
  return async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base() + path, { method, headers: { cookie, ...(method === "GET" ? {} : { "content-type": "application/json" }) }, body: method === "GET" ? undefined : JSON.stringify(body ?? {}) });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0]!;
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
}
async function person(name: string, lat = 33.4312, lng = -117.6123) {
  const send = client();
  const { status, body } = await send("POST", "/signup", { email: `${name}@example.com`, name, password: PASSWORD, lat, lng });
  assert.equal(status, 201);
  return { send, id: body.id as string };
}

test("accounts: sign up, log in, log out", async () => {
  const { send } = await person("Mila");
  assert.equal((await send("GET", "/me")).body.name, "Mila");
  await send("POST", "/logout");
  assert.equal((await send("GET", "/me")).body, null);
  assert.equal((await send("POST", "/login", { email: "MILA@example.com", password: PASSWORD })).status, 200);
  assert.equal((await send("POST", "/login", { email: "mila@example.com", password: "wrong" })).status, 401);
  assert.equal((await send("POST", "/login", { email: "nobody@example.com", password: "wrong" })).status, 401);
  assert.equal((await client()("POST", "/signup", { email: "Mila@Example.com", name: "X", password: PASSWORD, lat: 0, lng: 0 })).status, 409);
});

test("passwords and session tokens are never stored in plain form", async () => {
  await person("Mila");
  const { rows } = await db.query("SELECT password_hash, (SELECT length(token_hash) FROM sessions) AS bytes FROM users");
  assert.ok(!rows[0].password_hash.includes(PASSWORD));
  assert.equal(rows[0].bytes, 32);
});

test("offers show a rounded location and no email", async () => {
  const mila = await person("Mila", 33.4567, -117.6049), kat = await person("Kat");
  await mila.send("POST", "/offers", chard);
  const [offer] = (await kat.send("GET", "/offers")).body;
  assert.deepEqual(offer.owner, { id: mila.id, name: "Mila", lat: 33.46, lng: -117.6 });
  assert.ok(!JSON.stringify(offer).includes("@"));
});

test("offers are sorted by distance and can be filtered", async () => {
  const near = await person("Near", 33.44), far = await person("Far", 33.9), me = await person("Me", 33.43);
  await far.send("POST", "/offers", { ...chard, title: "Honey 100%", kind: "animal" });
  await near.send("POST", "/offers", chard);
  const all = (await me.send("GET", "/offers")).body;
  assert.deepEqual(all.map((o: { title: string }) => o.title), ["Chard", "Honey 100%"]);
  assert.ok(Math.abs(all[1].miles - 32.5) < 0.3, `got ${all[1].miles} miles`);
  assert.equal((await me.send("GET", "/offers?kind=animal")).body.length, 1);
  assert.equal((await me.send("GET", "/offers?q=CHARD")).body.length, 1);
  assert.equal((await me.send("GET", "/offers?q=%25")).body.length, 1, "a % is text, not a wildcard");
  assert.equal((await me.send("GET", "/offers?kind=car")).status, 400);
});

test("only the owner can delete an offer", async () => {
  const mila = await person("Mila"), kat = await person("Kat");
  const { id } = (await mila.send("POST", "/offers", chard)).body;
  assert.equal((await kat.send("DELETE", `/offers/${id}`)).status, 404);
  assert.equal((await mila.send("DELETE", `/offers/${id}`)).status, 204);
});

test("you can't post as someone else", async () => {
  const mila = await person("Mila"), kat = await person("Kat");
  await mila.send("POST", "/offers", { ...chard, ownerId: kat.id, owner_id: kat.id });
  assert.equal((await kat.send("GET", "/offers")).body[0].owner.name, "Mila");
});

test("messages are private to the two people in them", async () => {
  const mila = await person("Mila"), kat = await person("Kat"), jon = await person("Jon");
  const { id } = (await mila.send("POST", "/offers", chard)).body;
  assert.equal((await mila.send("POST", `/offers/${id}/messages`, { body: "Hi", to: kat.id })).status, 403, "owners can't message first");
  assert.equal((await kat.send("POST", `/offers/${id}/messages`, { body: "Trade for eggs?", to: jon.id })).status, 201);
  assert.equal((await mila.send("POST", `/offers/${id}/messages`, { body: "Yes!", to: kat.id })).status, 201);
  assert.deepEqual((await kat.send("GET", "/messages")).body.map((m: { body: string; mine: boolean; person: { name: string } }) => [m.body, m.mine, m.person.name]), [["Trade for eggs?", true, "Mila"], ["Yes!", false, "Mila"]]);
  assert.deepEqual((await jon.send("GET", "/messages")).body, []);
});

test("everything private needs a session", async () => {
  const send = client();
  for (const [method, path] of [["GET", "/offers"], ["POST", "/offers"], ["DELETE", "/offers/1"], ["GET", "/messages"], ["POST", "/offers/1/messages"]] as const) assert.equal((await send(method, path)).status, 401, path);
});

test("bad input gets a clear answer", async () => {
  const { send } = await person("Mila");
  assert.equal((await send("POST", "/offers", { ...chard, title: "  " })).status, 400);
  assert.equal((await send("DELETE", "/offers/abc")).status, 400);
  assert.equal((await send("POST", "/offers/999/messages", { body: "Hi" })).status, 404);
  assert.equal((await fetch(`${base()}/login`, { method: "POST", body: "email=a" })).status, 415);
  assert.equal((await fetch(`${base()}/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" })).status, 400);
});
