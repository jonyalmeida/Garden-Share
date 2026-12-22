# Garden Share

Trade extra produce, eggs and honey with your neighbors.

**[Try the live demo](https://jonyalmeida.github.io/garden-share/)** (no account needed)

I first built this in 2020. In December 2026 I rebuilt it, because the old version no longer ran safely: anyone could act as another user, and a public endpoint listed members' addresses. I directed AI coding agents for the rebuild. You can still see [the original](../../tree/c56e728).

## What it does

- Lays out offers near you like a market stall, closest first, with search and type filters
- Puts a price tag on each one that says what the owner wants to trade for
- Shows who's growing what on a map
- Previews your offer as you write it, with artwork chosen from its name
- Keeps a private conversation for each offer

## How it works

| Part | Stack |
|---|---|
| `server/` | Node.js, TypeScript, Express, PostgreSQL |
| `web/` | React, TypeScript, Vite, Leaflet and OpenStreetMap |

The live demo runs only in your browser, with made-up neighbors. The full version uses the server.

Some decisions worth a look, all in [`app.ts`](server/src/app.ts) and [`001_init.sql`](server/migrations/001_init.sql):

- **The session decides who you are.** User IDs sent by the browser are never trusted.
- **No addresses.** People pick a rough area. It's rounded to about 1 km before it's stored.
- **Messages stay between two people.** Owners can only reply to someone who wrote to them first.
- **Stolen database rows can't be used to sign in.** Session tokens are stored only as hashes, and passwords use scrypt.
- **Plain SQL.** Distance is calculated and sorted in PostgreSQL.

## Run it

You need Node.js 22.18 or newer. For the demo:

```sh
cd web && npm install && npm run dev
```

For the full version, create a PostgreSQL database, then:

```sh
export DATABASE_URL=postgresql://user:password@localhost:5432/garden_share COOKIE_SECURE=0
cd server && npm install && npm run seed && npm run dev

# in another terminal
cd web && VITE_USE_API=1 npm run dev
```

Sign in as `jon@example.com` with the password `garden-share-demo`.

## Test it

The tests run against a real PostgreSQL database and empty its tables, so give them their own:

```sh
cd server && TEST_DATABASE_URL=postgresql://user:password@localhost:5432/garden_test npm test
```

## Not done yet

- Email verification and password reset
- Blocking and reporting people
- Photos

MIT License.
