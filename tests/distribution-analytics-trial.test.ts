import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  buildOutboundTrackerScript,
  getAnalyticsSummary,
  recordAnalyticsEvent,
} from "../scripts/analytics.js";
import { createDevShelfApiGateway } from "../scripts/api-gateway.js";
import {
  buildFounderOutreachPitch,
  expireStaleTrialSpotlights,
  grantFreeTrialSpotlight,
} from "../scripts/spotlight-trial.js";
import { RuntimeFileStateStore } from "../scripts/state-store.js";
import { auditDevShelfDistribution } from "../scripts/verify-distribution.js";

describe("DevShelf Distribution: Outbound Analytics, 14-Day Trial Spotlight & Founder Outreach", () => {
  it("records outbound clicks, affiliate clicks, install copies, and serves outreach pitch over gateway", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "devshelf-analytics-"));
    try {
      const store = new RuntimeFileStateStore({ stateDir: tmpDir });
      const res1 = await recordAnalyticsEvent(store, {
        event: "outbound_click",
        slug: "keenable",
        name: "Keenable",
        targetUrl: "https://docs.keenable.ai",
      });
      assert.equal(res1.accepted, true);
      await recordAnalyticsEvent(store, {
        event: "install_copy",
        slug: "keenable",
        name: "Keenable",
      });
      await recordAnalyticsEvent(store, {
        event: "affiliate_click",
        slug: "digitalocean",
        targetUrl: "/go/digitalocean.html",
      });

      const summary = await getAnalyticsSummary(store, "keenable");
      assert.equal(summary.totals.outboundClicks, 1);
      assert.equal(summary.totals.installCopies, 1);

      const server = createDevShelfApiGateway({
        stateStore: store,
        requireAuth: false,
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const addr = server.address() as { port: number };
      try {
        const postRes = await fetch(`http://127.0.0.1:${addr.port}/api/v1/analytics/event`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "outbound_click",
            slug: "keenable",
            name: "Keenable",
            targetUrl: "https://docs.keenable.ai",
          }),
        });
        assert.equal(postRes.status, 202);

        const outRes = await fetch(
          `http://127.0.0.1:${addr.port}/api/v1/analytics/outreach?slug=keenable`,
        );
        assert.equal(outRes.status, 200);
        const body = (await outRes.json()) as {
          metrics: { outboundClicks: number; installCopies: number };
          outreach: {
            message: string;
            spotlightCheckoutUrl: string;
            partnerAnnualCheckoutUrl: string;
          };
        };
        assert.equal(body.metrics.outboundClicks, 2);
        assert.equal(body.metrics.installCopies, 1);
        assert.match(body.outreach.message, /2 clicks.*1 installs/);
        assert.match(
          body.outreach.spotlightCheckoutUrl,
          /^https:\/\/checkout\.dodopayments\.com\/buy\/pdt_/,
        );
        assert.match(
          body.outreach.partnerAnnualCheckoutUrl,
          /^https:\/\/checkout\.dodopayments\.com\/buy\/pdt_/,
        );
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("grants a 14-day Free Spotlight and cleanly expires it after expiry window", async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "devshelf-trial-"));
    try {
      const shelfDir = path.join(tmpRoot, "shelf");
      const stateDir = path.join(tmpRoot, "state");
      await fs.mkdir(shelfDir, { recursive: true });
      await fs.writeFile(
        path.join(shelfDir, "apis.json"),
        JSON.stringify(
          [
            {
              name: "Keenable",
              url: "https://docs.keenable.ai",
              category: "AI & Machine Learning",
              description: "Web search and page fetch API for AI agents.",
              auth: "No Key",
              rateLimit: "1000 req/hr",
              featured: false,
            },
          ],
          null,
          2,
        ),
        "utf8",
      );

      const store = new RuntimeFileStateStore({ stateDir });
      const startMs = Date.UTC(2026, 11, 1, 0, 0, 0);
      const grant = await grantFreeTrialSpotlight({
        name: "Keenable",
        days: 14,
        rootDir: tmpRoot,
        stateStore: store,
        nowMs: startMs,
      });
      assert.equal(grant.granted, true);
      assert.equal(grant.record?.days, 14);

      const afterGrant = JSON.parse(await fs.readFile(path.join(shelfDir, "apis.json"), "utf8"));
      assert.equal(afterGrant[0].featured, true);
      assert.equal(afterGrant[0].sponsorTier, "Free 14-Day Spotlight");

      const earlyExpire = await expireStaleTrialSpotlights({
        rootDir: tmpRoot,
        stateStore: store,
        nowMs: startMs + 7 * 86_400_000,
      });
      assert.equal(earlyExpire.expiredCount, 0);

      const expired = await expireStaleTrialSpotlights({
        rootDir: tmpRoot,
        stateStore: store,
        nowMs: startMs + 15 * 86_400_000,
      });
      assert.equal(expired.expiredCount, 1);
      const afterExpire = JSON.parse(await fs.readFile(path.join(shelfDir, "apis.json"), "utf8"));
      assert.equal(afterExpire[0].featured, false);
      assert.equal(afterExpire[0].sponsorTier, undefined);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("audits DevShelf live checkout URLs, sitemap, outbound tracker, and founder outreach links", () => {
    const script = buildOutboundTrackerScript();
    assert.match(script, /sendBeacon/);
    assert.match(script, /affiliate_click/);

    const pitch = buildFounderOutreachPitch({
      name: "Agent Desk",
      outboundClicks: 47,
      installCopies: 12,
      pageviews: 320,
      contributorHandle: "hdiesel323",
    });
    assert.match(pitch.message, /47 clicks/);
    assert.match(pitch.message, /12 installs/);
    assert.match(pitch.message, /\$19\/mo/);
    assert.match(pitch.message, /\$99\/yr/);

    const audit = auditDevShelfDistribution(process.cwd());
    assert.ok(audit.liveCheckoutUrls.length >= 1);
    assert.deepEqual(audit.sandboxCheckoutUrls, []);
    assert.ok(audit.sitemapUrlCount > 100);
    assert.equal(audit.hasRobotsTxt, true);
    assert.ok(audit.configuredAffiliates.includes("digitalocean"));
  });
});
