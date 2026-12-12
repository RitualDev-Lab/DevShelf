import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

describe("Phase 2: Named Stack Blueprints, Comparison Matrix & Live API Playground", () => {
  it("site/index.html and site/app.js expose named stack blueprints, ?stackName URL sync, and Mermaid/SVG diagrams", () => {
    const root = process.cwd();
    const indexHtml = fs.readFileSync(path.join(root, "site", "index.html"), "utf8");
    const appJs = fs.readFileSync(path.join(root, "site", "app.js"), "utf8");

    assert.ok(indexHtml.includes('id="stack-blueprint-name"'));
    assert.ok(indexHtml.includes('id="save-stack-blueprint-btn"'));
    assert.ok(indexHtml.includes('id="saved-blueprints-select"'));
    assert.ok(indexHtml.includes('data-stacktab="diagram"'));
    assert.ok(indexHtml.includes('id="stack-diagram-preview"'));

    assert.ok(appJs.includes("SAVED_BLUEPRINTS_KEY"));
    assert.ok(appJs.includes("renderStackDiagramSvg"));
    assert.ok(appJs.includes("renderStackMermaidBlock"));
    assert.ok(appJs.includes("stackName"));
    assert.ok(appJs.includes("GitHub Stars:"));
    // Phase 5 matrix shows maintenance status (grade + last-commit date when known).
    assert.ok(appJs.includes("Maintenance:"));
    assert.ok(appJs.includes("lastCommit"));
    assert.ok(appJs.includes("Self-Hosting:"));
    assert.ok(appJs.includes("Free-Tier Limit:"));

    // Ensure site/app.js parses cleanly with zero JS syntax errors
    assert.doesNotThrow(
      () => new Function(appJs),
      "site/app.js must be syntactically valid JavaScript",
    );
  });

  it("alternatives/*.html includes GitHub Stars, Last Commit, License, Self-Hosting, and Free-Tier Rate Limit columns", () => {
    const root = process.cwd();
    const altPath = path.join(root, "site", "alternatives", "postman.html");
    assert.ok(fs.existsSync(altPath), "Expected site/alternatives/postman.html");
    const html = fs.readFileSync(altPath, "utf8");

    for (const col of [
      "GitHub Stars",
      "Last Commit",
      "License",
      "Self-Hosting",
      "Free-Tier Rate Limit",
    ]) {
      assert.ok(
        html.includes(col),
        `Expected comparison column '${col}' on alternatives/postman.html`,
      );
    }
  });

  it("API detail pages embed a Live HTTP API Playground with valid inline JavaScript", () => {
    const root = process.cwd();
    const data = JSON.parse(fs.readFileSync(path.join(root, "site", "data.json"), "utf8"));
    const firstApi = data.resources.find((r: any) => r.type === "api");
    assert.ok(firstApi, "Expected at least one API resource in catalog");

    const slug = firstApi.name
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/^-+|-+$/g, "");
    const apiPagePath = path.join(root, "site", "tools", `${slug}.html`);
    assert.ok(fs.existsSync(apiPagePath), `Expected API detail page ${apiPagePath}`);

    const html = fs.readFileSync(apiPagePath, "utf8");
    assert.ok(html.includes('id="api-playground"'));
    assert.ok(html.includes('id="api-pg-method"'));
    assert.ok(html.includes('id="api-pg-url"'));
    assert.ok(html.includes('id="api-pg-curl"'));
    assert.ok(html.includes('id="api-pg-output"'));

    const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
      .map((m) => m[1])
      .filter((s) => !s.trim().startsWith("{"));
    assert.ok(scripts.length >= 1, "Expected inline API playground script");
    for (const s of scripts) {
      assert.doesNotThrow(() => new Function(s), "API playground inline script must parse cleanly");
    }
  });
});
