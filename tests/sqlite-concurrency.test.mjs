import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const projectRoot = path.resolve(import.meta.dirname, "..");

test("sqlite serializes overlapping writes and waits out another handle", { timeout: 30_000 }, async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "submail-sqlite-race-"));
  const databasePath = path.join(tempDir, "submail.sqlite");
  const child = spawn(process.execPath, ["--import", "tsx", "tests/sqlite-concurrency-worker.mjs"], {
    cwd: projectRoot,
    env: {
      ...process.env,
      NODE_ENV: "development",
      SUBMAIL_DB_DRIVER: "sqlite",
      SUBMAIL_DB_PATH: databasePath,
      SUBMAIL_STORAGE_DIR: tempDir,
      SUBMAIL_QUEUE_DRIVER: "memory"
    }
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });
  const exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", resolve);
  });
  assert.equal(exitCode, 0, output);
  assert.match(output, /sqlite-concurrency-ok 25/);
  await fs.rm(tempDir, { recursive: true, force: true });
});
