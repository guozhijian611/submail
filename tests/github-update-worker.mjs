import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";

const server = http.createServer((request, response) => {
  response.setHeader("content-type", "application/json");
  if (request.url === "/missing") {
    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Not Found" }));
    return;
  }
  response.end(JSON.stringify({
    tag_name: "v9.9.9",
    name: "Submail v9.9.9",
    body: "这是一次测试发布说明",
    html_url: "https://github.com/guozhijian611/submail/releases/tag/v9.9.9",
    published_at: "2026-12-01T00:00:00Z",
    draft: false,
    prerelease: false
  }));
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
assert(address && typeof address === "object");
process.env.SUBMAIL_UPDATE_FEED_URL = `http://127.0.0.1:${address.port}/latest`;
process.env.SUBMAIL_GITHUB_REPOSITORY = "guozhijian611/submail";

const updates = await import("../apps/api/src/updates.ts");
assert.equal(updates.compareVersions("0.1.0", "0.1.0"), 0);
assert.equal(updates.compareVersions("0.2.0", "0.1.9") > 0, true);
assert.equal(updates.compareVersions("v0.1.0", "0.9.0") < 0, true);

const available = await updates.checkForUpdate();
assert.equal(available.reachable, true);
assert.equal(available.latestVersion, "9.9.9");
assert.equal(available.updateAvailable, true);
assert.match(available.upgradeSteps[1], /git checkout v9.9.9/);
assert.match(available.releaseNotes ?? "", /测试发布说明/);

process.env.SUBMAIL_UPDATE_FEED_URL = `http://127.0.0.1:${address.port}/missing`;
const missing = await updates.checkForUpdate();
assert.equal(missing.reachable, true);
assert.equal(missing.updateAvailable, false);
assert.match(missing.error ?? "", /还没有正式发布/);

server.close();
console.log("github-update-ok");
