import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface DistributionAuditReport {
  ok: boolean;
  liveCheckoutUrls: string[];
  sandboxCheckoutUrls: string[];
  sitemapUrlCount: number;
  hasRobotsTxt: boolean;
  hasOutboundTracker: boolean;
  configuredAffiliates: string[];
  unconfiguredAffiliates: string[];
  issues: string[];
}

export function auditDevShelfDistribution(
  rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
): DistributionAuditReport {
  const issues: string[] = [];
  const siteDir = path.join(rootDir, "site");
  const sponsorsHtml = fs.readFileSync(path.join(siteDir, "sponsors.html"), "utf8");
  const checkoutMatches = [
    ...new Set(
      sponsorsHtml.match(/https:\/\/[a-z.-]*dodopayments\.com\/buy\/[a-zA-Z0-9_]+/g) || [],
    ),
  ];
  const productIdMatches =
    sponsorsHtml.match(/DODO_PRODUCT_ID\s*=\s*['"]([a-zA-Z0-9_]+)['"]/) || [];
  if (productIdMatches[1]) {
    checkoutMatches.push(`https://checkout.dodopayments.com/buy/${productIdMatches[1]}`);
  }
  const uniqueUrls = [...new Set(checkoutMatches)];
  const sandboxCheckoutUrls = uniqueUrls.filter((u) => {
    try {
      return new URL(u).hostname === "test.checkout.dodopayments.com";
    } catch {
      return false;
    }
  });
  const liveCheckoutUrls = uniqueUrls.filter((u) =>
    u.startsWith("https://checkout.dodopayments.com/buy/"),
  );

  if (liveCheckoutUrls.length === 0)
    issues.push("No live Dodo checkout URLs detected in site/sponsors.html");
  if (sandboxCheckoutUrls.length > 0)
    issues.push(`Sandbox Dodo URLs found: ${sandboxCheckoutUrls.join(", ")}`);

  const sitemapPath = path.join(siteDir, "sitemap.xml");
  const sitemapXml = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, "utf8") : "";
  const sitemapUrlCount = (sitemapXml.match(/<loc>/g) || []).length;
  if (sitemapUrlCount === 0) issues.push("site/sitemap.xml is missing or empty");

  const hasRobotsTxt = fs.existsSync(path.join(siteDir, "robots.txt"));
  if (!hasRobotsTxt) issues.push("site/robots.txt missing");

  const hasOutboundTracker =
    fs.existsSync(path.join(siteDir, "outbound-tracker.js")) &&
    fs.readFileSync(path.join(siteDir, "index.html"), "utf8").includes("outbound-tracker.js");
  if (!hasOutboundTracker) issues.push("Outbound click tracker not wired into site/index.html");

  const affiliatesPath = path.join(rootDir, "data", "affiliates.json");
  const configuredAffiliates: string[] = [];
  const unconfiguredAffiliates: string[] = [];
  if (fs.existsSync(affiliatesPath)) {
    const aff = JSON.parse(fs.readFileSync(affiliatesPath, "utf8")) as {
      partners?: Array<{ slug: string; affiliateConfigured?: boolean }>;
    };
    for (const p of aff.partners || []) {
      if (p.affiliateConfigured) configuredAffiliates.push(p.slug);
      else unconfiguredAffiliates.push(p.slug);
    }
  }

  return {
    ok: issues.length === 0,
    liveCheckoutUrls,
    sandboxCheckoutUrls,
    sitemapUrlCount,
    hasRobotsTxt,
    hasOutboundTracker,
    configuredAffiliates,
    unconfiguredAffiliates,
    issues,
  };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();

if (isDirectRun) {
  const report = auditDevShelfDistribution();
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exit(1);
}
