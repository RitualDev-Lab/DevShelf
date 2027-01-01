import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const read = (p) => readFileSync(resolve(p), "utf8");

describe("Phase 5 DevShelf sponsor honesty + funnel", () => {
  it("every sponsor package maps to a live Dodo product with a direct checkout URL", () => {
    const data = JSON.parse(read("data/sponsors.json"));
    const expected = {
      starter: "pdt_0NrFSkF5XLgBppfQRxgXN",
      newsletterSpotlight: "pdt_0NpjONLXnMYR9e2SUlYJt",
      categoryTakeover: "pdt_0NpjONGugY5QkrFDUaPva",
      mcpPro: "pdt_0NrFWlIkkreo5fOBIJWxI",
      enterprise: "pdt_0NrFSmrXT8zU2u5BKGJ7y",
    };
    for (const [tier, productId] of Object.entries(expected)) {
      const pkg = data.sponsorPackages[tier];
      assert.ok(pkg, `package ${tier} exists`);
      assert.equal(pkg.productId, productId, `${tier} productId`);
      assert.ok(
        pkg.checkoutUrl.startsWith(`https://checkout.dodopayments.com/buy/${productId}`),
        `${tier} checkoutUrl points at its Dodo product`,
      );
      assert.ok(
        !pkg.checkoutUrl.includes("devshelf.ritualdev.in/sponsors.html?tier="),
        `${tier} checkoutUrl is not a self-loop`,
      );
    }
    assert.match(
      data.activationNote || "",
      /only after payment is confirmed/,
      "activation honesty note present",
    );
  });

  it("sponsors page never creates a patron from checkout or a return URL alone", () => {
    const html = read("site/sponsors.html");
    assert.match(html, /DODO_TIER_PRODUCTS/, "tier->product map present");
    assert.match(html, /checkoutUrlFor\(tierKey\)/, "checkout uses per-tier product");
    assert.ok(!html.includes("`${DODO_BASE_URL}"), "single flex product checkout removed");
    assert.ok(!html.includes("saveSponsor(newEntry)"), "no pre-payment wall entry");
    assert.ok(!html.includes("saveSponsor(verifiedEntry)"), "no return-URL wall entry");
    assert.ok(
      !html.includes("showCelebrationModal(verifiedEntry)"),
      "no fake Verified celebration",
    );
    assert.match(html, /status', 'pending-review'/, "return URL uses pending-review, not success");
    assert.match(html, /devshelf_pending_sponsor_v1/, "order intent stored as pending only");
    assert.match(
      html,
      /removeItem\('devshelf_sponsors_v1'\)/,
      "legacy pre-payment local entries cleared",
    );
  });

  it("category sponsor rendering is expiry-gated (valid activeUntil ISO date)", () => {
    // Any categorySponsors entries present must carry a valid parseable
    // activeUntil timestamp; expired entries are allowed in data/sponsors.json
    // because generate-seo.ts expiry-gates them out of rendered output.
    const data = JSON.parse(read("data/sponsors.json"));
    for (const entry of Object.values(data.categorySponsors || {})) {
      assert.ok(entry.activeUntil, "category sponsor has activeUntil");
      assert.ok(
        Number.isFinite(Date.parse(entry.activeUntil)),
        `category sponsor activeUntil must be a valid date: ${entry.activeUntil}`,
      );
    }
    const seo = read("scripts/generate-seo.ts");
    assert.match(seo, /isCategorySponsorActive/, "SEO generator expiry-gates category sponsors");
    assert.match(seo, /activeUntil/, "SEO generator checks activeUntil");
  });
});
