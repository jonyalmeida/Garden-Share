import { createApp } from "./app.ts";
import { connect } from "./db.ts";
import { migrate } from "./migrate.ts";

const db = connect();
await migrate(db);
const port = Number(process.env.PORT ?? 8080);
const server = createApp(db, { secureCookies: process.env.COOKIE_SECURE !== "0" }).listen(port, () => console.log(`Garden Share API on port ${port}`));

for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => server.close(() => db.end()));
