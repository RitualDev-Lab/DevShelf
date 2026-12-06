import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { CURATED_DEVSHELF_STACK_CARDS, generateStackCardSvg } from "../scripts/generate-badges.ts";
import {
  buildDevShelfIssueUrl,
  parseDevShelfManifestYaml,
  syncDevShelfManifest,
  validateDevShelfManifest,
} from "../scripts/manifest-sync.ts";

test("Phase 4: Reusable GitHub Action & .devshelf.yml parser/validator work cleanly", async () => {
  const actionYmlPath = path.resolve(process.cwd(), "action.yml");
  assert.ok(fs.existsSync(actionYmlPath), "action.yml must exist at DevShelf root");
  const actionRaw = fs.readFileSync(actionYmlPath, "utf8");
  assert.ok(actionRaw.includes("manifest_path"));
  assert.ok(actionRaw.includes("action-entry.mjs"));
  assert.ok(actionRaw.includes("branding:"));
  assert.ok(actionRaw.includes("icon: 'book-open'"));
  assert.ok(actionRaw.includes("color: 'purple'"));
  const readmeRaw = fs.readFileSync(path.resolve(process.cwd(), "README.md"), "utf8");
  assert.ok(readmeRaw.includes("RitualDev-Lab/DevShelf@v1"));

  const sampleYaml = `
# DevShelf Manifest
name: FastLint CLI
type: cli
category: CLI & Developer Utilities
description: Blazing fast open-source linter with zero paywalls.
url: https://fastlint.example.dev
repo: https://github.com/example/fastlint
license: MIT
statusTags: [Open Source, Offline]
`;
  const parsed = parseDevShelfManifestYaml(sampleYaml);
  const validation = validateDevShelfManifest(parsed);
  assert.equal(validation.valid, true);
  assert.equal(validation.targetShelfFile, "cli-tools.json");
  assert.equal(validation.normalized.name, "FastLint CLI");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "devshelf-manifest-"));
  const tmpFile = path.join(tmpDir, ".devshelf.yml");
  fs.writeFileSync(tmpFile, sampleYaml, "utf8");
  const syncRes = await syncDevShelfManifest({ manifestPath: tmpFile, dryRun: true });
  assert.equal(syncRes.valid, true);
  assert.equal(syncRes.syncMode, "dry_run");
  assert.ok(syncRes.issueUrl.includes("template=01_submit_tool.yml"));

  const rejectedPaywall = validateDevShelfManifest({
    ...parsed,
    freeTier: "14-day free trial only, credit card required",
  });
  assert.equal(rejectedPaywall.valid, false);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("Phase 4: generateStackCardSvg renders multi-item glassmorphic SVG & escapes XML", () => {
  const svg = generateStackCardSvg({
    title: "Zero-Cost <SaaS> Stack",
    items: ["Supabase", "Resend", "Clerk", "Vercel", "Hono", "Biome", "Vitest"],
  });
  assert.ok(svg.includes("<svg"));
  assert.ok(svg.includes("Zero-Cost &lt;SaaS&gt; Stack"));
  assert.ok(svg.includes("Supabase"));
  assert.ok(svg.includes("+1 more tools"));
  assert.ok(!svg.includes("<SaaS>"));

  const issueUrl = buildDevShelfIssueUrl({
    name: "FastLint CLI",
    url: "https://fastlint.example.dev",
    repo: "https://github.com/example/fastlint",
    category: "CLI",
  });
  assert.ok(issueUrl.includes("template=01_submit_tool.yml"));
});

test("Phase 4: Stack Card SVGs, badges.html & Stack modal copy buttons exist cleanly", () => {
  const stacksDir = path.resolve(process.cwd(), "site", "api", "v1", "badges", "stacks");
  if (fs.existsSync(stacksDir)) {
    for (const preset of CURATED_DEVSHELF_STACK_CARDS) {
      assert.ok(fs.existsSync(path.join(stacksDir, `${preset.slug}.svg`)));
      if (preset.presetKey) {
        assert.ok(fs.existsSync(path.join(stacksDir, `${preset.presetKey}.svg`)));
      }
    }
    assert.ok(fs.existsSync(path.join(stacksDir, "custom.svg")));
  }

  const badgesHtml = fs.readFileSync(path.resolve(process.cwd(), "site", "badges.html"), "utf8");
  assert.ok(badgesHtml.includes("Embed Your Favorite DevShelf Stack on GitHub"));
  assert.ok(badgesHtml.includes(".devshelf.yml"));
  assert.ok(badgesHtml.includes("stack-card-copy-btn"));

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), "site", "index.html"), "utf8");
  assert.ok(indexHtml.includes("stack-card-img"));
  assert.ok(indexHtml.includes("copy-stack-card-btn"));

  const appJs = fs.readFileSync(path.resolve(process.cwd(), "site", "app.js"), "utf8");
  assert.ok(appJs.includes("stack-card-md"));
});
