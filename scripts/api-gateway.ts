import crypto from "node:crypto";
import http from "node:http";
import path from "node:path";
import { getAnalyticsSummary, recordAnalyticsEvent } from "./analytics.js";
import { OtlpHttpExporter, PrometheusMetrics, extractOrCreateRequestId } from "./observability.js";
import { buildFounderOutreachPitch } from "./spotlight-trial.js";
import { type DevShelfStateStore, createConfiguredDevShelfStateStore } from "./state-store.js";

export type DevShelfRole = "admin" | "security_auditor" | "developer";

export interface DevShelfApiKeyConfig {
  key: string;
  roles: DevShelfRole[];
  orgId?: string;
}

export interface DevShelfGatewayOptions {
  stateStore?: DevShelfStateStore;
  requireAuth?: boolean;
  apiKeys?: DevShelfApiKeyConfig[];
  hmacSecret?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  maxBodyBytes?: number;
  otelTracesEndpoint?: string;
  dependencyChecks?: Array<{ name: string; check: () => Promise<boolean> }>;
}

class BodyTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Request body exceeds limit of ${maxBytes} bytes`);
  }
}

function normalizeRoles(raw: unknown): DevShelfRole[] {
  const arr = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  const roles = new Set<DevShelfRole>();
  for (const item of arr) {
    const lower = String(item).trim().toLowerCase();
    if (lower === "admin" || lower === "owner") roles.add("admin");
    else if (lower === "security_auditor" || lower === "auditor" || lower === "secops") {
      roles.add("security_auditor");
    } else if (lower === "developer" || lower === "dev" || lower === "submitter") {
      roles.add("developer");
    }
  }
  return roles.size > 0 ? Array.from(roles) : ["developer"];
}

const COMPARE_SALT = crypto.randomBytes(16);

function timingSafeEquals(a: string, b: string): boolean {
  const da = crypto.scryptSync(a, COMPARE_SALT, 32);
  const db = crypto.scryptSync(b, COMPARE_SALT, 32);
  return crypto.timingSafeEqual(da, db);
}

function readBodyWithCap(req: http.IncomingMessage, maxBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && declared > maxBytes) {
      req.resume();
      reject(new BodyTooLargeError(maxBytes));
      return;
    }

    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    req.on("data", (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf-8");
      total += buf.length;
      if (total > maxBytes) {
        settled = true;
        req.destroy();
        reject(new BodyTooLargeError(maxBytes));
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString("utf-8"));
    });
    req.on("error", (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

export function createDevShelfApiGateway(options: DevShelfGatewayOptions = {}): http.Server {
  const stateStore =
    options.stateStore ??
    createConfiguredDevShelfStateStore({
      seedPaths: {
        sponsors: path.resolve(process.cwd(), "data", "sponsors.json"),
      },
    });

  const apiKeys = [...(options.apiKeys || [])];
  if (process.env.DEVSHELF_ADMIN_KEY) {
    apiKeys.push({ key: process.env.DEVSHELF_ADMIN_KEY, roles: ["admin"] });
  }
  const hmacSecret = options.hmacSecret || process.env.DEVSHELF_JWT_SECRET;
  const requireAuth =
    options.requireAuth ??
    (process.env.DEVSHELF_API_AUTH_REQUIRED === "true" ||
      process.env.NODE_ENV === "production" ||
      apiKeys.length > 0);

  const rateLimitMax = options.rateLimitMax ?? Number(process.env.DEVSHELF_RATE_LIMIT_MAX || 120);
  const rateLimitWindowMs =
    options.rateLimitWindowMs ?? Number(process.env.DEVSHELF_RATE_LIMIT_WINDOW_MS || 60_000);
  const maxBodyBytes =
    options.maxBodyBytes ?? Number(process.env.DEVSHELF_MAX_BODY_BYTES || 64 * 1024);
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const metrics = new PrometheusMetrics();
  const otlp = new OtlpHttpExporter({
    serviceName: "devshelf-gateway",
    tracesEndpoint: options.otelTracesEndpoint,
  });

  const authenticate = (
    req: http.IncomingMessage,
  ): { authenticated: boolean; roles: DevShelfRole[]; error?: string } => {
    const authHeader = req.headers.authorization;
    const xApiKey = req.headers["x-api-key"];
    const bearerJwt =
      typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")
        ? authHeader.slice(7).trim()
        : "";
    const rawCredential =
      bearerJwt || (typeof xApiKey === "string" && xApiKey.trim() ? xApiKey.trim() : "");

    if (!rawCredential) {
      if (!requireAuth) {
        return { authenticated: true, roles: ["developer", "admin", "security_auditor"] };
      }
      return {
        authenticated: false,
        roles: [],
        error: "Missing Authorization Bearer token or x-api-key",
      };
    }

    for (const entry of apiKeys) {
      if (entry.key && timingSafeEquals(rawCredential, entry.key)) {
        return { authenticated: true, roles: entry.roles };
      }
    }

    if (hmacSecret && bearerJwt && bearerJwt.split(".").length === 3) {
      const [h, p, s] = bearerJwt.split(".");
      try {
        const hdr = JSON.parse(Buffer.from(h, "base64url").toString("utf-8")) as { alg?: string };
        if (hdr.alg === "HS256") {
          const expected = crypto.createHmac("sha256", hmacSecret).update(`${h}.${p}`).digest();
          const provided = Buffer.from(s, "base64url");
          if (provided.length === expected.length && crypto.timingSafeEqual(provided, expected)) {
            const claims = JSON.parse(Buffer.from(p, "base64url").toString("utf-8")) as {
              exp?: number;
              roles?: unknown;
            };
            if (typeof claims.exp === "number" && claims.exp > Math.floor(Date.now() / 1000)) {
              return { authenticated: true, roles: normalizeRoles(claims.roles) };
            }
            return { authenticated: false, roles: [], error: "Bearer token has expired" };
          }
        }
      } catch {
        // invalid JWT
      }
    }

    return { authenticated: false, roles: [], error: "Invalid API key or bearer token" };
  };

  return http.createServer(async (req, res) => {
    const sendJson = (statusCode: number, data: unknown) => {
      res.writeHead(statusCode, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };

    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;
    const method = req.method || "GET";
    const requestId = extractOrCreateRequestId(req);
    const span = otlp.startSpan(`${method} ${pathname}`, req.headers.traceparent);
    span.setAttribute("http.method", method);
    span.setAttribute("http.target", pathname);
    span.setAttribute("request.id", requestId);
    res.setHeader("X-Request-Id", requestId);
    res.setHeader("traceparent", span.traceparent);
    res.once("finish", () => {
      metrics.inc("devshelf_http_requests_total", {
        method,
        path: pathname,
        status: String(res.statusCode || 200),
      });
      span.setAttribute("http.status_code", res.statusCode || 200);
      void span.end(res.statusCode >= 500 ? 2 : 1);
    });

    if (method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    // Rate limiting
    const now = Date.now();
    const clientIp =
      (typeof req.headers["x-forwarded-for"] === "string" &&
        req.headers["x-forwarded-for"].split(",")[0].trim()) ||
      req.socket.remoteAddress ||
      "local";
    const bucket = buckets.get(clientIp);
    const active =
      bucket && bucket.resetAt > now ? bucket : { count: 0, resetAt: now + rateLimitWindowMs };
    active.count += 1;
    buckets.set(clientIp, active);
    const remaining = Math.max(0, rateLimitMax - active.count);
    res.setHeader("X-RateLimit-Limit", String(rateLimitMax));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    if (active.count > rateLimitMax) {
      res.setHeader("Retry-After", String(Math.max(1, Math.ceil((active.resetAt - now) / 1000))));
      sendJson(429, { success: false, error: "Too many requests. Rate limit exceeded." });
      return;
    }

    const requireRoles = (allowed: DevShelfRole[]): boolean => {
      const auth = authenticate(req);
      if (!auth.authenticated) {
        sendJson(401, { success: false, error: auth.error || "Unauthorized" });
        return false;
      }
      if (!auth.roles.some((r) => allowed.includes(r))) {
        sendJson(403, {
          success: false,
          error: `Forbidden: requires role in [${allowed.join(", ")}]`,
        });
        return false;
      }
      return true;
    };

    const parseJsonBody = async (): Promise<Record<string, any> | null> => {
      try {
        const raw = await readBodyWithCap(req, maxBodyBytes);
        return JSON.parse(raw || "{}") as Record<string, any>;
      } catch (err) {
        if (err instanceof BodyTooLargeError) {
          sendJson(413, { success: false, error: err.message });
          return null;
        }
        sendJson(400, { success: false, error: "Invalid JSON payload" });
        return null;
      }
    };

    if ((pathname === "/api/v1/health" || pathname === "/healthz") && method === "GET") {
      sendJson(200, {
        status: "healthy",
        service: "DevShelf API Gateway",
        requestId,
        stateBackend: stateStore.backend,
        authRequired: requireAuth,
      });
      return;
    }

    if (pathname === "/readyz" && method === "GET") {
      const dependencies: Record<string, boolean> = {};
      let ready = true;
      try {
        await stateStore.getJson("sponsors", { patrons: [], stats: {} });
        dependencies.stateStore = true;
      } catch {
        dependencies.stateStore = false;
        ready = false;
      }
      for (const dep of options.dependencyChecks || []) {
        try {
          dependencies[dep.name] = await dep.check();
        } catch {
          dependencies[dep.name] = false;
        }
        if (!dependencies[dep.name]) ready = false;
      }
      sendJson(ready ? 200 : 503, {
        status: ready ? "ready" : "not_ready",
        service: "DevShelf API Gateway",
        requestId,
        dependencies,
      });
      return;
    }

    if (pathname === "/metrics" && method === "GET") {
      metrics.inc("devshelf_metrics_scrapes_total");
      res.writeHead(200, { "Content-Type": "text/plain; version=0.0.4; charset=utf-8" });
      res.end(metrics.toPrometheus());
      return;
    }

    if (pathname === "/api/v1/sponsors" && method === "GET") {
      const sponsors = await stateStore.getJson("sponsors", { patrons: [], stats: {} });
      sendJson(200, sponsors);
      return;
    }

    if (pathname === "/api/v1/submissions" && method === "GET") {
      if (!requireRoles(["admin", "security_auditor"])) return;
      const submissions = await stateStore.getJson<any[]>("submissions", []);
      sendJson(200, { count: submissions.length, submissions });
      return;
    }

    if (pathname === "/api/v1/subscribers" && method === "GET") {
      if (!requireRoles(["admin", "security_auditor"])) return;
      const subscribers = await stateStore.getJson<any[]>("subscribers", []);
      sendJson(200, { count: subscribers.length, subscribers });
      return;
    }

    if (pathname === "/api/v1/submit" && method === "POST") {
      if (!requireRoles(["admin", "developer"])) return;
      const payload = await parseJsonBody();
      if (!payload) return;
      const name = String(payload.name || payload.item?.name || "").trim();
      const urlVal = String(payload.url || payload.repo || payload.item?.url || "").trim();
      if (!name || !urlVal) {
        sendJson(400, { success: false, error: "name and url/repo are required" });
        return;
      }
      const existing = await stateStore.getJson<any[]>("submissions", []);
      const record = {
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name,
        url: urlVal,
        status: "queued",
        submittedAt: new Date().toISOString(),
      };
      existing.push(record);
      await stateStore.setJson("submissions", existing);
      sendJson(201, { success: true, submission: record });
      return;
    }

    const subPatchMatch = pathname.match(/^\/api\/v1\/submissions\/([^/]+)$/);
    if (subPatchMatch && (method === "PATCH" || method === "DELETE")) {
      if (!requireRoles(["admin"])) return;
      const id = decodeURIComponent(subPatchMatch[1]);
      const existing = await stateStore.getJson<any[]>("submissions", []);
      const idx = existing.findIndex((s) => s.id === id);
      if (idx === -1) {
        sendJson(404, { success: false, error: `Submission "${id}" not found` });
        return;
      }
      if (method === "DELETE") {
        existing.splice(idx, 1);
        await stateStore.setJson("submissions", existing);
        sendJson(200, { success: true, deleted: id });
        return;
      }
      const patch = await parseJsonBody();
      if (!patch) return;
      existing[idx] = { ...existing[idx], ...patch, id, updatedAt: new Date().toISOString() };
      await stateStore.setJson("submissions", existing);
      sendJson(200, { success: true, submission: existing[idx] });
      return;
    }

    if (pathname === "/api/v1/subscribe" && method === "POST") {
      if (!requireRoles(["admin", "developer"])) return;
      const payload = await parseJsonBody();
      if (!payload) return;
      const email = String(payload.email || "")
        .trim()
        .toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(400, { success: false, error: "Valid email is required" });
        return;
      }
      const subscribers = await stateStore.getJson<any[]>("subscribers", []);
      if (!subscribers.some((s) => s.email === email)) {
        subscribers.push({ email, subscribedAt: new Date().toISOString(), status: "active" });
        await stateStore.setJson("subscribers", subscribers);
      }
      sendJson(201, { success: true, email });
      return;
    }

    if (pathname === "/api/v1/analytics/event" && method === "POST") {
      try {
        const raw = await readBodyWithCap(req, Math.min(maxBodyBytes, 4096));
        const payload = JSON.parse(raw || "{}") as Record<string, unknown>;
        const out = await recordAnalyticsEvent(stateStore, payload);
        if (!out.accepted) {
          sendJson(400, { success: false, error: out.error });
          return;
        }
        sendJson(202, { success: true, record: out.record });
      } catch (err) {
        if (err instanceof BodyTooLargeError) {
          sendJson(413, { success: false, error: err.message });
          return;
        }
        sendJson(400, { success: false, error: "Invalid JSON analytics payload" });
      }
      return;
    }

    if (pathname === "/api/v1/analytics/summary" && method === "GET") {
      if (requireAuth && !requireRoles(["admin", "security_auditor", "developer"])) return;
      const slug = url.searchParams.get("slug") || undefined;
      const summary = await getAnalyticsSummary(stateStore, slug);
      sendJson(200, { success: true, ...summary });
      return;
    }

    if (pathname === "/api/v1/analytics/outreach" && method === "GET") {
      if (requireAuth && !requireRoles(["admin", "security_auditor"])) return;
      const slug = url.searchParams.get("slug") || "";
      const name = url.searchParams.get("name") || slug;
      if (!slug) {
        sendJson(400, { success: false, error: "slug query parameter is required" });
        return;
      }
      const summary = await getAnalyticsSummary(stateStore, slug);
      const item = summary.items[0];
      const pitch = buildFounderOutreachPitch({
        name: item?.name || name,
        slug,
        outboundClicks: item?.outboundClicks ?? 0,
        installCopies: item?.installCopies ?? 0,
        affiliateClicks: item?.affiliateClicks ?? 0,
        pageviews: item?.pageviews ?? 0,
      });
      sendJson(200, { success: true, metrics: item || null, outreach: pitch });
      return;
    }

    sendJson(404, { success: false, error: "Not found" });
  });
}
