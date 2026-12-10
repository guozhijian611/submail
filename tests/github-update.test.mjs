import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import test from "node:test";

const projectRoot = path.resolve(import.meta.dirname, "..");

test("github update check compares the latest release with this app", { timeout: 20_000 }, async () => {
  const child = spawn(process.execPath, ["--import", "tsx", "tests/github-update-worker.mjs"], {
    cwd: projectRoot,
    env: { ...process.env }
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
  assert.match(output, /github-update-ok/);
});
