import fs from "node:fs";

export type PublicLinkStatus = "healthy" | "redirected" | "bot_challenge" | "degraded" | "down";

export interface ResourceLinkHealth {
  status: PublicLinkStatus;
  ok: boolean;
  httpStatus?: number | string;
  checkedAt: string;
  latencyMs?: number;
  redirectUrl?: string;
  consecutiveFailures?: number;
}

interface UptimeEndpoint {
  name?: string;
  url?: string;
  status?: number | string;
  ok?: boolean;
  healthStatus?: PublicLinkStatus;
  lastVerifiedAt?: string;
  latencyMs?: number;
  redirectUrl?: string;
  consecutiveFailures?: number;
}

interface UptimeReport {
  lastChecked?: string;
  endpoints?: UptimeEndpoint[];
}

export interface LinkHealthResource {
  name: string;
  url?: string;
  repo?: string;
  linkHealth?: ResourceLinkHealth;
  lastCheckedAt?: string;
}

function normalizeUrl(value?: string): string {
  if (!value) return "";
  try {
    const url = new URL(value);
    url.hash = "";
    url.search = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return value.trim().replace(/\/$/, "").toLowerCase();
  }
}

function isPublicLinkStatus(value: unknown): value is PublicLinkStatus {
  return ["healthy", "redirected", "bot_challenge", "degraded", "down"].includes(String(value));
}

export function readLinkHealthIndex(filePath: string): Map<string, ResourceLinkHealth> {
  const index = new Map<string, ResourceLinkHealth>();
  try {
    const report = JSON.parse(fs.readFileSync(filePath, "utf8")) as UptimeReport;
    for (const endpoint of report.endpoints || []) {
      const checkedAt = endpoint.lastVerifiedAt || report.lastChecked;
      if (!checkedAt) continue;
      const status = isPublicLinkStatus(endpoint.healthStatus)
        ? endpoint.healthStatus
        : typeof endpoint.ok === "boolean"
          ? endpoint.ok
            ? "healthy"
            : "degraded"
          : undefined;
      if (!status) continue;
      const health: ResourceLinkHealth = {
        status,
        ok: typeof endpoint.ok === "boolean" ? endpoint.ok : status === "healthy",
        ...(endpoint.status !== undefined ? { httpStatus: endpoint.status } : {}),
        checkedAt,
        ...(typeof endpoint.latencyMs === "number" ? { latencyMs: endpoint.latencyMs } : {}),
        ...(endpoint.redirectUrl ? { redirectUrl: endpoint.redirectUrl } : {}),
        ...(typeof endpoint.consecutiveFailures === "number"
          ? { consecutiveFailures: endpoint.consecutiveFailures }
          : {}),
      };
      if (endpoint.name) index.set(`name:${endpoint.name.trim().toLowerCase()}`, health);
      const normalizedUrl = normalizeUrl(endpoint.url);
      if (normalizedUrl) index.set(`url:${normalizedUrl}`, health);
    }
  } catch {
    // Missing or invalid telemetry means “not checked”, never a fabricated healthy result.
  }
  return index;
}

export function attachLinkHealth<T extends LinkHealthResource>(
  resources: T[],
  index: Map<string, ResourceLinkHealth>,
): T[] {
  return resources.map((resource) => {
    const health =
      index.get(`url:${normalizeUrl(resource.url || resource.repo)}`) ||
      index.get(`name:${resource.name.trim().toLowerCase()}`);
    if (!health) return resource;
    return { ...resource, linkHealth: health, lastCheckedAt: health.checkedAt };
  });
}
