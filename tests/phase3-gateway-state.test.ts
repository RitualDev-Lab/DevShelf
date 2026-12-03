import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { startStreamableHttpServer } from "../bin/lib/http-server.js";
import { activateSponsor } from "../scripts/activate-sponsor.js";
import { createDevShelfApiGateway } from "../scripts/api-gateway.js";
import {
  CloudflareD1StateStore,
  CloudflareKvStateStore,
  RuntimeFileStateStore,
} from "../scripts/state-store.js";

describe("Phase 3 (DevShelf): D1/KV State, API Gateway RBAC, Rate Limiting & Body Caps", () => {
  it("CloudflareD1StateStore & CloudflareKvStateStore persist JSON cleanly over REST APIs", async () => {
    const d1Rows = new Map<string, string>();
    const kvRows = new Map<string, string>();
    let port = 0;

    const cfServer = http.createServer((req, res) => {
      let body = "";
      req.on("data", (c) => {
        body += c;
      });
      req.on("end", () => {
        const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
        if (url.pathname.endsWith("/d1/database/db-ds/query") && req.method === "POST") {
          const parsed = JSON.parse(body) as { sql: string; params: unknown[] };
          if (parsed.sql.startsWith("INSERT INTO")) {
            d1Rows.set(String(parsed.params[0]), String(parsed.params[1]));
          } else if (parsed.sql.startsWith("SELECT value_json")) {
            const val = d1Rows.get(String(parsed.params[0]));
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                success: true,
                result: [{ results: val ? [{ value_json: val }] : [] }],
              }),
            );
            return;
          }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true, result: [{ results: [] }] }));
          return;
        }
        if (url.pathname.includes("/storage/kv/namespaces/kv-ds/values/")) {
          const key = decodeURIComponent(url.pathname.split("/values/")[1]);
          if (req.method === "PUT") {
            kvRows.set(key, body);
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true }));
            return;
          }
          if (req.method === "GET") {
            const val = kvRows.get(key);
            if (!val) {
              res.writeHead(404);
              res.end();
              return;
            }
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(val);
            return;
          }
        }
        res.writeHead(404);
        res.end();
      });
    });

    await new Promise<void>((res) =>
      cfServer.listen(0, "127.0.0.1", () => {
        port = (cfServer.address() as { port: number }).port;
        res();
      }),
    );

    try {
      const apiBaseUrl = `http://127.0.0.1:${port}`;
      const d1 = new CloudflareD1StateStore({
        accountId: "acc-ds",
        databaseId: "db-ds",
        apiToken: "cf-tok",
        apiBaseUrl,
      });
      await d1.setJson("submissions", [{ id: "sub_ds_1" }]);
      const gotD1 = await d1.getJson<Array<{ id: string }>>("submissions", []);
      assert.equal(gotD1[0].id, "sub_ds_1");

      const kv = new CloudflareKvStateStore({
        accountId: "acc-ds",
        namespaceId: "kv-ds",
        apiToken: "cf-tok",
        apiBaseUrl,
      });
      await kv.setJson("subscribers", [{ email: "sub@devshelf.test" }]);
      const gotKv = await kv.getJson<Array<{ email: string }>>("subscribers", []);
      assert.equal(gotKv[0].email, "sub@devshelf.test");
    } finally {
      await new Promise<void>((res) => cfServer.close(() => res()));
    }
  });

  it("enforces API auth, RBAC roles, body caps (413), and rate limiting (429) on DevShelf API Gateway", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "devshelf-gw-"));
    const stateStore = new RuntimeFileStateStore({ stateDir: tmpDir });
    const sponsorsBefore = fs.readFileSync(path.resolve("data", "sponsors.json"), "utf8");

    const server = createDevShelfApiGateway({
      stateStore,
      requireAuth: true,
      apiKeys: [
        { key: "ds-admin", roles: ["admin"] },
        { key: "ds-auditor", roles: ["security_auditor"] },
        { key: "ds-dev", roles: ["developer"] },
      ],
      rateLimitMax: 6,
      rateLimitWindowMs: 60_000,
      maxBodyBytes: 512,
    });

    await new Promise<void>((res) => server.listen(0, "127.0.0.1", res));
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}`;

    try {
      const unauth = await fetch(`${base}/api/v1/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "t", url: "https://t.dev" }),
      });
      assert.equal(unauth.status, 401);

      const audSubmit = await fetch(`${base}/api/v1/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": "ds-auditor" },
        body: JSON.stringify({ name: "t", url: "https://t.dev" }),
      });
      assert.equal(audSubmit.status, 403);

      const devReadSubs = await fetch(`${base}/api/v1/submissions`, {
        headers: { "x-api-key": "ds-dev" },
      });
      assert.equal(devReadSubs.status, 403);

      const oversized = await fetch(`${base}/api/v1/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": "ds-dev" },
        body: JSON.stringify({ name: "huge", url: `https://huge.dev/${"x".repeat(800)}` }),
      });
      assert.equal(oversized.status, 413);

      const devSubmit = await fetch(`${base}/api/v1/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": "ds-dev" },
        body: JSON.stringify({ name: "NewCLI", url: "https://newcli.dev" }),
      });
      assert.equal(devSubmit.status, 201);
      const subBody = (await devSubmit.json()) as { submission: { id: string } };

      const admApprove = await fetch(`${base}/api/v1/submissions/${subBody.submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-api-key": "ds-admin" },
        body: JSON.stringify({ status: "approved" }),
      });
      assert.equal(admApprove.status, 200);

      const rateLimited = await fetch(`${base}/api/v1/health`);
      assert.equal(rateLimited.status, 429);
      assert.ok(rateLimited.headers.get("retry-after"));

      // Sponsor activation via stateStore keeps git data/sponsors.json clean
      await activateSponsor({
        name: "RuntimeSponsor",
        url: "https://runtimesponsor.dev",
        category: "cli",
        tier: "starter_9",
        skipBuild: true,
        stateStore,
      });
      const storedSponsors = await stateStore.getJson<{ patrons: Array<{ name: string }> }>(
        "sponsors",
        { patrons: [] },
      );
      assert.ok(storedSponsors.patrons.some((p) => p.name === "RuntimeSponsor"));
      assert.equal(fs.readFileSync(path.resolve("data", "sponsors.json"), "utf8"), sponsorsBefore);
    } finally {
      await new Promise<void>((res) => server.close(() => res()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("hardens DevShelf Streamable HTTP MCP server with API key auth, body cap (413), and rate limit (429)", async () => {
    const server = await startStreamableHttpServer({
      port: 0,
      tools: [],
      handleToolCall: async () => ({ ok: true }),
      getCatalog: async () => ({ totalCount: 600 }),
      apiKey: "mcp-secret-key",
      maxBodyBytes: 256,
      rateLimitMax: 4,
    });
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}`;

    try {
      const unauth = await fetch(`${base}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
      });
      assert.equal(unauth.status, 401);

      const tooBig = await fetch(`${base}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": "mcp-secret-key" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping", pad: "a".repeat(500) }),
      });
      assert.equal(tooBig.status, 413);

      const okPing = await fetch(`${base}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": "mcp-secret-key" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "ping" }),
      });
      assert.equal(okPing.status, 200);

      await fetch(`${base}/health`);
      const limited = await fetch(`${base}/health`);
      assert.equal(limited.status, 429);
    } finally {
      await new Promise<void>((res) => server.close(() => res()));
    }
  });
});
