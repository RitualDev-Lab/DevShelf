import fsSync from "node:fs";
import path from "node:path";

export type MaintenanceGrade = "A" | "B" | "C" | "D" | "F";

export interface RepoHealthMetrics {
  stars?: number | null;
  pushedAt?: string;
  commitVelocity?: number;
  openClosedIssueRatio?: number;
  contributorCount?: number;
  archived?: boolean;
  licenseSpdx?: string;
}

export interface MaintenanceTelemetry {
  maintenanceGrade: MaintenanceGrade;
  busFactorScore: number;
  commitVelocity: number;
  openClosedIssueRatio: number;
  contributorCount: number;
  stars: number | null;
  pushedAt: string;
  archived: boolean;
}

export interface PricingBaselineEntry {
  name: string;
  freeTier?: string;
  rateLimit?: string;
  numericQuota?: number | null;
  verifiedZeroPaywall?: boolean;
  snapshotAt: string;
}

export interface PricingDriftAlert {
  toolName: string;
  type: "QUOTA_SHRINKAGE" | "PAYWALL_ADDED" | "LICENSE_DRIFT";
  severity: "warning" | "critical";
  summary: string;
  detectedAt: string;
}

export function parseGitHubOwnerRepo(urlStr?: string): { owner: string; repo: string } | null {
  if (!urlStr) return null;
  try {
    const parsed = new URL(urlStr.trim());
    if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") {
      return null;
    }
    const parts = parsed.pathname.replace(/^\/+/, "").replace(/\/+$/, "").split("/");
    if (parts.length < 2 || !parts[0] || !parts[1]) return null;
    return {
      owner: parts[0],
      repo: parts[1].replace(/\.git$/i, ""),
    };
  } catch {
    return null;
  }
}

/**
 * Compute A–F Maintenance & Bus-Factor grade with deterministic offline fallback.
 */
export function computeMaintenanceGrade(
  metrics: Partial<RepoHealthMetrics> = {},
  options: { isFirstParty?: boolean; hasRepo?: boolean; fallbackDate?: string } = {},
): MaintenanceTelemetry {
  const archived = Boolean(metrics.archived);
  const pushedAt =
    (typeof metrics.pushedAt === "string" && metrics.pushedAt) ||
    options.fallbackDate ||
    new Date().toISOString();
  const contributorCount =
    typeof metrics.contributorCount === "number" && Number.isFinite(metrics.contributorCount)
      ? Math.max(0, Math.round(metrics.contributorCount))
      : options.isFirstParty
        ? 4
        : options.hasRepo
          ? 2
          : 1;
  const commitVelocity =
    typeof metrics.commitVelocity === "number" && Number.isFinite(metrics.commitVelocity)
      ? Math.max(0, Math.round(metrics.commitVelocity * 10) / 10)
      : options.isFirstParty
        ? 12
        : options.hasRepo
          ? 5
          : 1;
  const openClosedIssueRatio =
    typeof metrics.openClosedIssueRatio === "number" &&
    Number.isFinite(metrics.openClosedIssueRatio)
      ? Math.max(0, Math.round(metrics.openClosedIssueRatio * 100) / 100)
      : options.isFirstParty
        ? 0.15
        : 0.35;
  const stars =
    typeof metrics.stars === "number" && Number.isFinite(metrics.stars) ? metrics.stars : null;

  let points = 0;
  const ageDays = Math.max(0, Math.floor((Date.now() - new Date(pushedAt).getTime()) / 86400000));
  if (archived) {
    points += 0;
  } else if (!Number.isNaN(ageDays)) {
    if (ageDays <= 30) points += 35;
    else if (ageDays <= 90) points += 28;
    else if (ageDays <= 180) points += 18;
    else if (ageDays <= 365) points += 8;
  } else {
    points += 20;
  }

  if (contributorCount >= 10) points += 25;
  else if (contributorCount >= 5) points += 20;
  else if (contributorCount >= 2) points += 14;
  else points += 6;

  if (commitVelocity >= 10) points += 20;
  else if (commitVelocity >= 4) points += 15;
  else if (commitVelocity >= 1) points += 10;
  else points += 2;

  if (openClosedIssueRatio <= 0.25) points += 20;
  else if (openClosedIssueRatio <= 0.6) points += 14;
  else if (openClosedIssueRatio <= 1.0) points += 8;
  else points += 3;

  if (archived) {
    points = Math.min(points, 35);
  }

  let maintenanceGrade: MaintenanceGrade = "F";
  if (points >= 85) maintenanceGrade = "A";
  else if (points >= 70) maintenanceGrade = "B";
  else if (points >= 55) maintenanceGrade = "C";
  else if (points >= 40) maintenanceGrade = "D";

  const busRaw = Math.min(
    10,
    Math.max(
      1,
      (contributorCount >= 5 ? 6 : contributorCount * 1.4) + Math.min(4, commitVelocity * 0.35),
    ),
  );
  const busFactorScore = Math.round((archived ? Math.min(busRaw, 3) : busRaw) * 10) / 10;

  return {
    maintenanceGrade,
    busFactorScore,
    commitVelocity,
    openClosedIssueRatio,
    contributorCount,
    stars,
    pushedAt,
    archived,
  };
}

/**
 * Extract numeric quota magnitude (e.g. "10,000 req/day" -> 10000, "5k/mo" -> 5000).
 */
export function parseNumericQuota(text?: string): number | null {
  if (!text) return null;
  const match = String(text).match(/(\d[\d,]*(?:\.\d+)?)\s*(k|m)?/i);
  if (!match) return null;
  const base = Number.parseFloat(match[1].replace(/,/g, ""));
  if (!Number.isFinite(base)) return null;
  const suffix = (match[2] || "").toLowerCase();
  if (suffix === "k") return Math.round(base * 1000);
  if (suffix === "m") return Math.round(base * 1_000_000);
  return base;
}

/**
 * Detect pricing/quota shrinkage or newly introduced paywall traps compared to baseline snapshot.
 */
export function detectPricingDrift(
  baseline: PricingBaselineEntry | undefined,
  current: {
    name: string;
    freeTier?: string;
    rateLimit?: string;
    pageText?: string;
    license?: string;
    remoteLicense?: string;
  },
  detectedAt = new Date().toISOString(),
): PricingDriftAlert[] {
  const alerts: PricingDriftAlert[] = [];
  const currQuotaText = current.rateLimit || current.freeTier || "";
  const currNumeric = parseNumericQuota(currQuotaText);
  const baseNumeric =
    baseline?.numericQuota ?? parseNumericQuota(baseline?.rateLimit || baseline?.freeTier);

  if (baseNumeric && currNumeric && currNumeric < baseNumeric * 0.75) {
    alerts.push({
      toolName: current.name,
      type: "QUOTA_SHRINKAGE",
      severity: currNumeric < baseNumeric * 0.5 ? "critical" : "warning",
      summary: `Free quota shrank from ${baseNumeric.toLocaleString()} to ${currNumeric.toLocaleString()} (${currQuotaText})`,
      detectedAt,
    });
  }

  const combinedText = `${currQuotaText} ${current.pageText || ""}`.toLowerCase();
  if (
    /\b(free tier discontinued|no free tier|credit card required|credit card will be charged after trial|14-day free trial only|paid-only)\b/i.test(
      combinedText,
    )
  ) {
    alerts.push({
      toolName: current.name,
      type: "PAYWALL_ADDED",
      severity: "critical",
      summary: "Paywall or mandatory credit-card requirement detected on pricing/free tier.",
      detectedAt,
    });
  }

  if (
    current.license &&
    current.remoteLicense &&
    /\b(mit|apache|bsd)\b/i.test(current.license) &&
    /\b(busl|bsl|sspl|proprietary|commercial|polyform)\b/i.test(current.remoteLicense)
  ) {
    alerts.push({
      toolName: current.name,
      type: "LICENSE_DRIFT",
      severity: "critical",
      summary: `License shifted from ${current.license} to ${current.remoteLicense}`,
      detectedAt,
    });
  }

  return alerts;
}

export function loadRepoHealthCache(dataDir: string): Record<string, RepoHealthMetrics> {
  try {
    const filePath = path.join(dataDir, "repo-health.json");
    if (!fsSync.existsSync(filePath)) return {};
    const parsed = JSON.parse(fsSync.readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed.repos || parsed : {};
  } catch {
    return {};
  }
}

export function loadPricingWatchCache(dataDir: string): {
  baselines: Record<string, PricingBaselineEntry>;
  alerts: Record<string, PricingDriftAlert[]>;
} {
  try {
    const filePath = path.join(dataDir, "pricing-watch.json");
    if (!fsSync.existsSync(filePath)) return { baselines: {}, alerts: {} };
    const parsed = JSON.parse(fsSync.readFileSync(filePath, "utf8"));
    return {
      baselines: parsed?.baselines && typeof parsed.baselines === "object" ? parsed.baselines : {},
      alerts: parsed?.alerts && typeof parsed.alerts === "object" ? parsed.alerts : {},
    };
  } catch {
    return { baselines: {}, alerts: {} };
  }
}

export function buildFlagDriftIssueUrl(item: {
  name: string;
  url?: string;
  repo?: string;
}): string {
  const params = new URLSearchParams({
    template: "06_report_broken_link.yml",
    title: `[Pricing Drift / Broken]: ${item.name}`,
    resource_name: item.name,
    broken_url: item.url || item.repo || "https://devshelf.ritualdev.in",
    error_type: "Requires Paid Plan / Expired Free Tier",
  });
  return `https://github.com/RitualDev-Lab/DevShelf/issues/new?${params.toString()}`;
}
