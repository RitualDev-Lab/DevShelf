import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  buildFlagDriftIssueUrl,
  computeMaintenanceGrade,
  detectPricingDrift,
  loadPricingWatchCache,
  loadRepoHealthCache,
  parseGitHubOwnerRepo,
  parseNumericQuota,
} from "../scripts/phase3-telemetry.ts";

test("parseGitHubOwnerRepo extracts valid owner/repo only from github.com", () => {
  assert.deepEqual(parseGitHubOwnerRepo("https://github.com/RitualDev-Lab/DevShelf"), {
    owner: "RitualDev-Lab",
    repo: "DevShelf",
  });
  assert.equal(parseGitHubOwnerRepo("https://evilgithub.com/a/b"), null);
});

test("computeMaintenanceGrade produces A-F grades and respects archived flag", () => {
  const freshNow = new Date().toISOString();
  const gradeA = computeMaintenanceGrade({
    stars: 5000,
    pushedAt: freshNow,
    commitVelocity: 14,
    openClosedIssueRatio: 0.1,
    contributorCount: 15,
    archived: false,
  });
  assert.equal(gradeA.maintenanceGrade, "A");
  assert.ok(gradeA.busFactorScore >= 9);

  const archived = computeMaintenanceGrade({
    stars: 5000,
    pushedAt: freshNow,
    commitVelocity: 14,
    openClosedIssueRatio: 0.1,
    contributorCount: 15,
    archived: true,
  });
  assert.equal(archived.maintenanceGrade, "F");
  assert.ok(archived.busFactorScore <= 3);

  const offlineFallback = computeMaintenanceGrade({}, { hasRepo: true });
  assert.ok(["A", "B", "C", "D", "F"].includes(offlineFallback.maintenanceGrade));
  assert.equal(offlineFallback.stars, null);
});

test("parseNumericQuota & detectPricingDrift detect quota shrinkage, paywalls & license shifts", () => {
  assert.equal(parseNumericQuota("10,000 req/month"), 10000);
  assert.equal(parseNumericQuota("5k requests/day"), 5000);

  const alerts = detectPricingDrift(
    {
      name: "SampleAPI",
      freeTier: "10,000 req/month",
      numericQuota: 10000,
      snapshotAt: "2026-01-01T00:00:00Z",
    },
    {
      name: "SampleAPI",
      freeTier: "1,000 req/month (credit card required)",
      license: "MIT",
      remoteLicense: "BUSL-1.1",
    },
  );
  const types = alerts.map((a) => a.type);
  assert.ok(types.includes("QUOTA_SHRINKAGE"));
  assert.ok(types.includes("PAYWALL_ADDED"));
  assert.ok(types.includes("LICENSE_DRIFT"));
});

test("buildFlagDriftIssueUrl points to 06_report_broken_link.yml with prefilled fields", () => {
  const url = buildFlagDriftIssueUrl({
    name: "GimmeProxy",
    url: "https://gimmeproxy.com",
  });
  assert.ok(url.includes("template=06_report_broken_link.yml"));
  assert.ok(url.includes("resource_name=GimmeProxy"));
  assert.ok(url.includes("Expired+Free+Tier"));
});

test("seeded repo-health.json, pricing-watch.json, and Phase 3 site outputs exist", () => {
  const root = process.cwd();
  const dataDir = path.join(root, "data");
  const health = loadRepoHealthCache(dataDir);
  assert.ok(Object.keys(health).length >= 100);

  const watch = loadPricingWatchCache(dataDir);
  assert.ok(Object.keys(watch.baselines).length >= 100);

  const dataJsonPath = path.join(root, "site", "data.json");
  if (fs.existsSync(dataJsonPath)) {
    const payload = JSON.parse(fs.readFileSync(dataJsonPath, "utf8"));
    const firstTool = payload.resources[0];
    assert.ok(["A", "B", "C", "D", "F"].includes(firstTool.maintenanceGrade));
    assert.equal(typeof firstTool.busFactorScore, "number");
  }

  const appJs = fs.readFileSync(path.join(root, "site", "app.js"), "utf8");
  assert.ok(appJs.includes("Maintenance Grade"));
  assert.ok(appJs.includes("Pricing Watch"));

  const sampleToolHtmlPath = path.join(root, "site", "tools", "supabase.html");
  if (fs.existsSync(sampleToolHtmlPath)) {
    const html = fs.readFileSync(sampleToolHtmlPath, "utf8");
    assert.ok(html.includes("Flag Pricing Drift / Broken"));
    assert.ok(html.includes("Maintenance &amp; Bus Factor"));
  }
});
