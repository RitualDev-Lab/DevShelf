import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type net from "node:net";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { startStreamableHttpServer } from "../bin/lib/http-server.js";
import { createDevShelfApiGateway } from "../scripts/api-gateway.js";
import { RuntimeFileStateStore } from "../scripts/state-store.js";

describe("Phase 4 (DevShelf): Gateway & MCP HTTP Server Observability, OTLP & Probes", () => {
  it("exposes /healthz, dependency-aware /readyz, /metrics, correlation IDs, and OTLP spans on API gateway", async () => {
    let depHealthy = true;
    const traces: unknown[] = [];
    const otlpSink = http.createServer((req, res) => {
      let body = "";
      req.on("data", (c) => {
        body += c;
      });
      req.on("end", () => {
        traces.push(JSON.parse(body));
        res.writeHead(200).end("ok");
      });
    });
    await new Promise<void>((resolve) => otlpSink.listen(0, "127.0.0.1", resolve));
    const otlpPort = (otlpSink.address() as net.AddressInfo).port;

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "devshelf-obs-"));
    const store = new RuntimeFileStateStore({ dir: tmpDir });
    const gateway = createDevShelfApiGateway({
      stateStore: store,
      otelTracesEndpoint: `http://127.0.0.1:${otlpPort}/v1/traces`,
      dependencyChecks: [{ name: "d1-binding", check: async () => depHealthy }],
    });
    await new Promise<void>((resolve) => gateway.listen(0, "127.0.0.1", resolve));
    const gwPort = (gateway.address() as net.AddressInfo).port;

    try {
      const hRes = await fetch(`http://127.0.0.1:${gwPort}/healthz`, {
        headers: { "X-Request-Id": "req-ds-456" },
      });
      assert.equal(hRes.status, 200);
      assert.equal(hRes.headers.get("x-request-id"), "req-ds-456");
      assert.ok(hRes.headers.get("traceparent")?.startsWith("00-"));

      const rOk = await fetch(`http://127.0.0.1:${gwPort}/readyz`);
      assert.equal(rOk.status, 200);

      depHealthy = false;
      const rFail = await fetch(`http://127.0.0.1:${gwPort}/readyz`);
      assert.equal(rFail.status, 503);

      const mRes = await fetch(`http://127.0.0.1:${gwPort}/metrics`);
      assert.equal(mRes.status, 200);
      assert.ok((await mRes.text()).includes("devshelf_http_requests_total"));
      await new Promise((r) => setTimeout(r, 40));
      assert.ok(traces.length >= 1);
    } finally {
      await new Promise<void>((resolve) => gateway.close(() => resolve()));
      await new Promise<void>((resolve) => otlpSink.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("exposes /healthz, /readyz, /metrics, and correlation headers on bin/lib/http-server.js", async () => {
    const server = await startStreamableHttpServer({
      port: 0,
      pkg: { version: "1.1.3" },
      tools: [],
      handleToolCall: async () => ({}),
      getCatalog: async () => ({ totalCount: 630 }),
    });
    const addr = server.address() as net.AddressInfo;

    try {
      const hRes = await fetch(`http://127.0.0.1:${addr.port}/healthz`);
      assert.equal(hRes.status, 200);
      assert.ok(hRes.headers.get("x-request-id"));
      assert.ok(hRes.headers.get("traceparent")?.startsWith("00-"));

      const rRes = await fetch(`http://127.0.0.1:${addr.port}/readyz`);
      assert.equal(rRes.status, 200);

      const mRes = await fetch(`http://127.0.0.1:${addr.port}/metrics`);
      assert.equal(mRes.status, 200);
      assert.ok((await mRes.text()).includes("devshelf_mcp_http_requests_total"));
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
