import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test, { describe } from "node:test";
import vm from "node:vm";

describe("DevShelf Site UI, A11y & Verification Architecture Suite", () => {
  const root = process.cwd();
  const indexPath = path.join(root, "site", "index.html");
  const statusPath = path.join(root, "site", "status.html");
  const appJsPath = path.join(root, "site", "app.js");

  test("site/index.html enforces responsive mobile viewport layout", () => {
    assert.strictEqual(fs.existsSync(indexPath), true);
    const html = fs.readFileSync(indexPath, "utf8");

    assert.match(
      html,
      /<meta\s+name=["']viewport["']\s+content=["'][^"']*width=device-width[^"']*initial-scale=1\.0[^"']*["']/i,
      "Mobile viewport meta tag must be present for responsive layouts",
    );
  });

  test("site/index.html provides accessible search input with keyboard shortcut hint", () => {
    const html = fs.readFileSync(indexPath, "utf8");

    // Search input id and placeholder
    assert.match(html, /id=["']search-input["']/i, "Search input must have id 'search-input'");
    assert.match(html, /placeholder=["'][^"']+["']/i, "Search input must provide placeholder");

    // Keyboard shortcut hint
    assert.match(
      html,
      /class=["'][^"']*kbd[^"']*["']|\/\s*to\s*search|\bkbd\b/i,
      "Must surface '/' shortcut indicator",
    );
  });

  test("site/index.html provides category filters and links to status dashboard", () => {
    const html = fs.readFileSync(indexPath, "utf8");

    // Category filter tabs
    assert.match(html, /data-category=["']all["']/i);
    assert.match(html, /data-category=["']ai["']/i);
    assert.match(html, /data-category=["']cli["']/i);
    assert.match(html, /data-category=["']api["']/i);

    // Link to public health status dashboard
    assert.match(html, /href=["']status\.html["']/i, "Must link to public health dashboard");
  });

  test("site/app.js implements keyboard navigation and empty search states", () => {
    assert.strictEqual(fs.existsSync(appJsPath), true);
    const code = fs.readFileSync(appJsPath, "utf8");
    const html = fs.readFileSync(indexPath, "utf8");

    // Keyboard navigation shortcuts
    assert.match(code, /e\.key === ["']\/["']/, "Must support '/' key to focus search");
    assert.match(code, /e\.key === ["']Escape["']/, "Must support 'Escape' key to clear/dismiss");

    // Empty state container in index.html and control logic in app.js
    assert.match(html, /id=["']empty-state["']/i, "Must have #empty-state container");
    assert.match(html, /No matching resources found/i, "Must provide empty state message");
    assert.match(html, /id=["']reset-filters-btn["']/i, "Must have reset filters button");
    assert.match(
      code,
      /emptyState\.classList\.remove\(["']hidden["']\)/,
      "app.js must display empty state when 0 matches",
    );
  });

  test("site/status.html documents the 3 distinct verification tiers", () => {
    assert.strictEqual(fs.existsSync(statusPath), true);
    const html = fs.readFileSync(statusPath, "utf8");

    // 1. Web Reachability
    assert.match(html, /Reachable Web Endpoint/i, "Must declare Reachable Web Endpoint tier");
    assert.match(html, /lastCheckedAt/i, "Must mention lastCheckedAt telemetry");

    // 2. Working API
    assert.match(html, /Working API \/ Service Health/i, "Must declare Working API tier");
    assert.match(html, /lastVerifiedAt/i, "Must mention lastVerifiedAt telemetry");

    // 3. Zero-Paywall Policy
    assert.match(html, /Zero-Paywall Policy Audit/i, "Must declare Zero-Paywall audit tier");
    assert.match(html, /pricingVerifiedAt/i, "Must mention pricingVerifiedAt telemetry");
  });

  test("site/status.html and CLI enforce transparent sponsor & editorial independence", () => {
    const html = fs.readFileSync(statusPath, "utf8");

    // Status page sponsor policy
    assert.match(
      html,
      /Sponsor &amp; Partner Policy|Sponsoring never bypasses health audits/i,
      "Status dashboard must disclose sponsor editorial independence",
    );

    // CLI sponsors command output
    const stdout = execSync("node bin/cli.js sponsors", { encoding: "utf8", cwd: root });
    assert.match(
      stdout,
      /Editorial Independence: Sponsoring does not bypass DevShelf zero-paywall audits/i,
      "CLI sponsors command must disclose editorial independence",
    );
  });

  test("site/status.html has balanced <section> tags", () => {
    const html = fs.readFileSync(statusPath, "utf8");
    const openCount = (html.match(/<section\b/gi) || []).length;
    const closeCount = (html.match(/<\/section>/gi) || []).length;
    assert.ok(openCount > 0, "Expected at least one <section> tag");
    assert.strictEqual(
      openCount,
      closeCount,
      `Expected balanced <section> tags (${openCount} open vs ${closeCount} close)`,
    );
  });

  test("site/status.html escapes HTML in rendered endpoints and checks verifiedZeroPaywall", async () => {
    const html = fs.readFileSync(statusPath, "utf8");
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
    assert.ok(scriptMatch, "Expected inline dashboard <script> in site/status.html");

    const elements = new Map<string, any>();
    const makeEl = (id: string) => {
      const el = {
        id,
        innerHTML: "",
        textContent: "",
        className: "",
        dataset: {},
        classList: { add() {}, remove() {} },
        addEventListener() {},
      };
      elements.set(id, el);
      return el;
    };

    const mockEndpoints = [
      {
        name: `XSS <img src=x onerror="alert(1)"> & 'Tool'`,
        url: `https://example.com/tool?a=1&b='2'`,
        redirectUrl: `https://redirect.example.com/?q=<script>&k="v"`,
        status: 200,
        ok: true,
        healthStatus: "healthy",
        latencyMs: 42,
        verifiedZeroPaywall: true,
      },
      {
        name: "Unverified Tool",
        url: "javascript:alert(1)",
        status: 500,
        ok: false,
        healthStatus: "down",
        verifiedZeroPaywall: false,
      },
    ];

    const sandbox: any = {
      URL,
      window: {},
      document: {
        getElementById: (id: string) => elements.get(id) || makeEl(id),
        querySelectorAll: () => [],
      },
      fetch: async () => ({
        ok: true,
        json: async () => ({
          lastChecked: "2026-01-01T00:00:00.000Z",
          healthPercent: 50,
          totalChecked: 2,
          endpoints: mockEndpoints,
        }),
      }),
      console,
    };

    vm.runInNewContext(scriptMatch[1], sandbox);
    await new Promise((resolve) => setTimeout(resolve, 20));

    const rendered = elements.get("endpoints-list")?.innerHTML || "";
    assert.ok(rendered.length > 0, "Expected endpoints-list innerHTML to be rendered");
    assert.ok(!rendered.includes("<img src=x"), "Must escape <img> tag in item.name");
    assert.ok(!rendered.includes("<script>"), "Must escape <script> tag in item.redirectUrl");
    assert.ok(
      !rendered.includes('href="javascript:alert(1)"'),
      "Must not emit clickable javascript: href",
    );
    assert.ok(
      rendered.includes(
        "XSS &lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#039;Tool&#039;",
      ),
      "Must HTML-escape &, <, >, \", ' in item.name",
    );

    const verifiedMatches = rendered.match(/Zero-Paywall Verified/g) || [];
    assert.strictEqual(
      verifiedMatches.length,
      1,
      "Only the item with verifiedZeroPaywall: true should show the Zero-Paywall Verified badge",
    );
  });

  test("all core DevShelf site pages share unified Studio header tabs, mobile drawer, and full footer", () => {
    const pages = [
      "index.html",
      "badges.html",
      "directory.html",
      "playground.html",
      "sponsors.html",
      "status.html",
      "newsletter.html",
    ];
    for (const page of pages) {
      const html = fs.readFileSync(path.join(root, "site", page), "utf8");
      assert.ok(html.includes("bg-[#070A10]"), `${page} must use Studio obsidian background`);
      assert.ok(html.includes('id="mobile-nav-drawer"'), `${page} must include mobile nav drawer`);
      for (const link of [
        "directory.html",
        "playground.html",
        "badges.html",
        "status.html",
        "newsletter.html",
        "sponsors.html",
        "llms.txt",
      ]) {
        assert.ok(html.includes(`href="${link}"`), `${page} must link to ${link}`);
      }
      const footerMatch = html.match(/<footer[\s\S]*?<\/footer>/i);
      assert.ok(footerMatch, `${page} must include a <footer>`);
      for (const footerLink of ["directory.html", "badges.html", "status.html", "sponsors.html"]) {
        assert.ok(footerMatch[0].includes(footerLink), `${page} footer must include ${footerLink}`);
      }
    }
  });
});
