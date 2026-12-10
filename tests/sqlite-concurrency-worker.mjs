import Database from "better-sqlite3";
import { db } from "../apps/api/src/db.ts";

await db.prepare("CREATE TABLE IF NOT EXISTS race_probe (id INTEGER PRIMARY KEY AUTOINCREMENT, n INTEGER NOT NULL)").run();

const writers = Array.from({ length: 24 }, (_, index) => db.transaction(async () => {
  await db.prepare("INSERT INTO race_probe (n) VALUES (?)").run(index);
  await db.prepare("SELECT COUNT(*) AS count FROM race_probe").get();
}));
const readers = Array.from({ length: 24 }, () => db.prepare("SELECT COUNT(*) AS count FROM race_probe").get());
await Promise.all([...writers, ...readers]);

const other = new Database(process.env.SUBMAIL_DB_PATH, { timeout: 1_000 });
other.pragma("busy_timeout = 1000");
other.exec("BEGIN IMMEDIATE");
const pending = db.transaction(async () => {
  await db.prepare("INSERT INTO race_probe (n) VALUES (1000)").run();
});
await new Promise((resolve) => setTimeout(resolve, 250));
other.exec("COMMIT");
other.close();
await pending;

const row = await db.prepare("SELECT COUNT(*) AS count FROM race_probe").get();
if (Number(row?.count) !== 25) {
  throw new Error(`expected 25 rows, got ${row?.count}`);
}
await db.close();
console.log("sqlite-concurrency-ok 25");
