import crypto from "node:crypto";
import http from "node:http";

/**
 * Modern Streamable HTTP and SSE transport for hosted serverless deployments
 * @param {object} options
 * @param {number} options.port
 * @param {object} options.pkg
 * @param {string} options.milestone
 * @param {Array} options.tools
 * @param {Function} options.handleToolCall
 * @param {Function} options.getCatalog
 * @returns {Promise<import("node:http").Server>}
 */
export async function startStreamableHttpServer({
  port = 8080,
  pkg = {},
  milestone = "550+",
  tools = [],
  handleToolCall,
  getCatalog,
  maxBodyBytes = 1024 * 1024,
  rateLimitMax = 240,
  rateLimitWindowMs = 60_000,
  apiKey,
}) {
  const catalog = await getCatalog().catch(() => null);
  const configuredKey = apiKey || process.env.DEVSHELF_MCP_API_KEY;
  const buckets = new Map();
  const metricCounters = new Map();
  const incMetric = (name, labels = {}) => {
    const labelStr = Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}="${String(v).replace(/["\\\n]/g, "_")}"`)
      .join(",");
    const key = labelStr ? `${name}{${labelStr}}` : name;
    metricCounters.set(key, (metricCounters.get(key) || 0) + 1);
  };

  const server = http.createServer(async (req, res) => {
    const host = req.headers.host || `localhost:${port}`;
    const url = new URL(req.url || "/", `http://${host}`);
    const hdrReqId = req.headers["x-request-id"] || req.headers["x-correlation-id"];
    const requestId =
      typeof hdrReqId === "string" && hdrReqId.trim()
        ? hdrReqId.trim().slice(0, 128)
        : `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const incomingTp =
      typeof req.headers.traceparent === "string" ? req.headers.traceparent.trim() : "";
    const tpParts = incomingTp.split("-");
    const traceId =
      tpParts.length >= 4 && /^[0-9a-f]{32}$/i.test(tpParts[1])
        ? tpParts[1].toLowerCase()
        : crypto.randomBytes(16).toString("hex");
    const traceparent = `00-${traceId}-${crypto.randomBytes(8).toString("hex")}-01`;

    res.setHeader("X-Request-Id", requestId);
    res.setHeader("traceparent", traceparent);
    res.once("finish", () => {
      incMetric("devshelf_mcp_http_requests_total", {
        method: req.method || "GET",
        path: url.pathname,
        status: String(res.statusCode || 200),
      });
    });

    // Enable CORS for web-based MCP clients
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, x-api-key, x-mcp-version, x-request-id, traceparent",
    );

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    // Sliding rate limit check
    const now = Date.now();
    const clientIp = req.socket?.remoteAddress || "local";
    const entry = buckets.get(clientIp);
    const active =
      entry && entry.resetAt > now ? entry : { count: 0, resetAt: now + rateLimitWindowMs };
    active.count += 1;
    buckets.set(clientIp, active);
    if (active.count > rateLimitMax) {
      res.writeHead(429, {
        "Content-Type": "application/json",
        "Retry-After": String(Math.max(1, Math.ceil((active.resetAt - now) / 1000))),
      });
      res.end(JSON.stringify({ error: "Too many requests" }));
      return;
    }

    if (url.pathname === "/health" || url.pathname === "/ping" || url.pathname === "/healthz") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: "healthy",
          name: "devshelf-mcp",
          requestId,
          version: pkg.version || "1.1.2",
          protocolVersion: "2024-11-05",
          transports: ["stdio", "streamable-http", "sse"],
          curatedTools: catalog?.totalCount || 550,
          milestone,
        }),
      );
      return;
    }

    if (url.pathname === "/readyz") {
      let liveCatalog = catalog;
      if (!liveCatalog) {
        liveCatalog = await getCatalog().catch(() => null);
      }
      const ready = Boolean(liveCatalog);
      res.writeHead(ready ? 200 : 503, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: ready ? "ready" : "not_ready",
          name: "devshelf-mcp",
          requestId,
          dependencies: { catalog: ready },
        }),
      );
      return;
    }

    if (url.pathname === "/metrics") {
      incMetric("devshelf_mcp_metrics_scrapes_total");
      const lines = Array.from(metricCounters.entries()).map(([k, v]) => `${k} ${v}`);
      res.writeHead(200, { "Content-Type": "text/plain; version=0.0.4; charset=utf-8" });
      res.end(`${lines.join("\n")}\n`);
      return;
    }

    if (configuredKey) {
      const auth = String(req.headers.authorization || "");
      const supplied = auth.toLowerCase().startsWith("bearer ")
        ? auth.slice(7).trim()
        : String(req.headers["x-api-key"] || "").trim();
      if (!supplied || supplied !== configuredKey) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Unauthorized" }));
        return;
      }
    }

    if (req.method === "GET" && (url.pathname === "/sse" || url.pathname === "/events")) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      res.write(`event: endpoint\ndata: ${url.origin}/mcp\n\n`);
      const keepAlive = setInterval(() => {
        res.write(": keep-alive\n\n");
      }, 15000);
      req.on("close", () => clearInterval(keepAlive));
      return;
    }

    // Streamable HTTP JSON-RPC endpoint (POST /mcp or POST /)
    if (
      req.method === "POST" &&
      (url.pathname === "/mcp" || url.pathname === "/" || url.pathname === "/message")
    ) {
      const contentLen = Number(req.headers["content-length"]);
      if (Number.isFinite(contentLen) && contentLen > maxBodyBytes) {
        req.resume();
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Payload too large" }));
        return;
      }
      const chunks = [];
      let totalBytes = 0;
      let aborted = false;
      req.on("data", (chunk) => {
        if (aborted) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
        totalBytes += buf.length;
        if (totalBytes > maxBodyBytes) {
          aborted = true;
          req.destroy();
          res.writeHead(413, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Payload too large" }));
          return;
        }
        chunks.push(buf);
      });
      req.on("end", async () => {
        if (aborted) return;
        const body = Buffer.concat(chunks).toString("utf8");
        try {
          const rpcReq = JSON.parse(body);
          const { id, method, params } = rpcReq;

          if (method === "initialize") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                jsonrpc: "2.0",
                id,
                result: {
                  protocolVersion: "2024-11-05",
                  serverInfo: { name: "devshelf-mcp", version: pkg.version || "1.1.2" },
                  capabilities: { tools: {} },
                },
              }),
            );
            return;
          }

          if (method === "notifications/initialized") {
            res.writeHead(204);
            res.end();
            return;
          }

          if (method === "ping") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ jsonrpc: "2.0", id, result: {} }));
            return;
          }

          if (method === "tools/list") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ jsonrpc: "2.0", id, result: { tools } }));
            return;
          }

          if (method === "tools/call") {
            const toolName = params?.name;
            const toolArgs = params?.arguments || {};
            const output = await handleToolCall(toolName, toolArgs);
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                jsonrpc: "2.0",
                id,
                result: {
                  content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
                },
              }),
            );
            return;
          }

          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id,
              error: { code: -32601, message: `Method not found: ${method}` },
            }),
          );
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              id: null,
              error: { code: -32700, message: `Internal error: ${err.message}` },
            }),
          );
        }
      });
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("DevShelf MCP Server - Supported Endpoints: /mcp (POST), /sse (GET), /health (GET)\n");
  });

  return new Promise((resolve) => {
    server.listen(port, () => {
      process.stderr.write(
        `🚀 [DevShelf MCP Server] Running on Streamable HTTP transport at http://localhost:${port}/mcp (${milestone} tools ready).\n`,
      );
      resolve(server);
    });
  });
}
