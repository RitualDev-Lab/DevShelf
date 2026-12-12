import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { attachLinkHealth, readLinkHealthIndex } from "../scripts/link-health.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

test("Phase 5: link-health index attaches check timestamps by URL, then name", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "devshelf-link-health-"));
  try {
    const reportPath = path.join(tmp, "uptime.json");
    fs.writeFileSync(
      reportPath,
      JSON.stringify({
        lastChecked: "2026-12-01T00:00:00.000Z",
        endpoints: [
          {
            name: "Bruno",
            url: "https://github.com/usebruno/bruno",
            status: 200,
            ok: true,
            healthStatus: "healthy",
            latencyMs: 120,
            lastVerifiedAt: "2026-12-01T01:00:00.000Z",
          },
          {
            name: "Legacy API",
            url: "https://legacy.example.com/api",
            status: 403,
            ok: true,
            healthStatus: "bot_challenge",
            lastVerifiedAt: "2026-11-20T01:00:00.000Z",
          },
        ],
      }),
    );

    const index = readLinkHealthIndex(reportPath);
    const resources = attachLinkHealth(
      [
        // Trailing slash + query string must still match the endpoint URL.
        { name: "Bruno", repo: "https://github.com/usebruno/bruno/?tab=readme" },
        { name: "Legacy API" },
        { name: "Never Checked" },
      ],
      index,
    );

    assert.equal(resources[0]?.linkHealth?.status, "healthy");
    assert.equal(resources[0]?.lastCheckedAt, "2026-12-01T01:00:00.000Z");
    assert.equal(resources[1]?.linkHealth?.status, "bot_challenge");
    assert.equal(resources[2]?.linkHealth, undefined);
    assert.equal(resources[2]?.lastCheckedAt, undefined);

    // Missing/invalid telemetry must yield "not checked", never a fabricated pass.
    assert.equal(readLinkHealthIndex(path.join(tmp, "missing.json")).size, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Phase 5: shipped site data carries per-listing link health from the latest report", () => {
  const data = JSON.parse(read("site/data.json"));
  const resources = data.resources as Array<Record<string, unknown>>;
  assert.ok(resources.length > 0);
  const checked = resources.filter((r) => r.linkHealth);
  assert.ok(checked.length > 0, "build-site must embed linkHealth into site/data.json");
  for (const r of checked) {
    assert.equal(typeof r.lastCheckedAt, "string");
  }
});

test("Phase 5: cards, collections, compare, and corrections are wired in the site", () => {
  const code = read("site/app.js");
  const html = read("site/index.html");
  const status = read("site/status.html");

  // Freshness & trust on cards + status page.
  assert.match(code, /Link health: not checked yet/);
  assert.match(code, /ageDays < 0 \|\| ageDays > 30 \? "stale"/);
  assert.match(status, /stale or future-dated/);
  assert.match(status, /Undated check/);
  assert.match(status, /count-unchecked/);

  // Saved & shareable collections via URL hash, applied without reload.
  assert.match(code, /hashParams\.set\("collection",/);
  assert.match(code, /addEventListener\("hashchange"/);
  assert.match(code, /function getStackShareUrl\(\)[\s\S]*?#\$\{params\.toString\(\)\}/);

  // Side-by-side comparison is capped at 2-3 tools and shareable via hash.
  assert.match(code, /myCompareList\.length >= 3/);
  assert.match(code, /params\.set\("compare", slugs\.join\(","\)\)/);
  assert.match(html, /id="share-compare-btn"/);
  assert.doesNotMatch(html, /compare-select-4/);

  // 1-click correction + submission pre-fill use the issue-form templates.
  assert.match(code, /template: "07_content_report\.yml"/);
  assert.match(code, /Incorrect listing details \/ correction/);
  assert.match(code, /template: "01_submit_tool\.yml"/);
  // Dropdown pre-fill needs the exact option label, not the JSON boolean.
  assert.match(code, /native_binary:\s*nativeBinaryLabel/);
  assert.doesNotMatch(code, /native_binary: data\.nativeBinary/);
  assert.match(html, /id="wz-subcategory"/);
});

test("Phase 5: issue templates and submission parser agree on the new fields", () => {
  const submit = read(".github/ISSUE_TEMPLATE/01_submit_tool.yml");
  assert.match(submit, /id: auth/);
  assert.match(submit, /id: free_tier/);
  assert.match(submit, /Code Signed/);

  const report = read(".github/ISSUE_TEMPLATE/07_content_report.yml");
  assert.match(report, /Incorrect listing details \/ correction/);
  assert.match(report, /id: acknowledgment/);

  const processor = read("scripts/process-submission.ts");
  assert.match(processor, /authentication requirement/);
  assert.match(processor, /free tier allowance \/ quota/);
});
