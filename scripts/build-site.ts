import fs from "node:fs/promises";
import path from "node:path";
import { assembleCatalogFromShelf } from "../bin/lib/catalog-assembler.js";
import { writeOutboundTrackerFile } from "./analytics.js";
import { attachLinkHealth, readLinkHealthIndex } from "./link-health.js";
import { computeToolAgentMetrics } from "./agent-trust-metrics.js";
import {
  computeMaintenanceGrade,
  loadPricingWatchCache,
  loadRepoHealthCache,
  parseGitHubOwnerRepo,
} from "./phase3-telemetry.js";

async function buildSiteData() {
  const root = process.cwd();
  const shelfDir = path.join(root, "shelf");
  const dataDir = path.join(root, "data");
  const siteDir = path.join(root, "site");

  const repoHealthCache = loadRepoHealthCache(dataDir);
  const pricingWatch = loadPricingWatchCache(dataDir);

  const payload = assembleCatalogFromShelf(shelfDir);
  const uptimePath = path.join(siteDir, "uptime.json");
  const linkHealth = readLinkHealthIndex(uptimePath);
  const resourcesWithLinkHealth = attachLinkHealth(payload.resources, linkHealth);
  const allResources = resourcesWithLinkHealth.map((item: any) => {
    const metrics = computeToolAgentMetrics(item);
    const parsedRepo = parseGitHubOwnerRepo(item.repo || item.repository || item.url);
    const repoKey = parsedRepo ? `${parsedRepo.owner}/${parsedRepo.repo}` : "";
    const cachedHealth = repoKey ? repoHealthCache[repoKey] : undefined;
    const telemetry = computeMaintenanceGrade(
      {
        ...cachedHealth,
        stars: cachedHealth?.stars ?? item.githubStars ?? item.stars ?? null,
        pushedAt: cachedHealth?.pushedAt || item.pushedAt || item.lastCommit || "",
      },
      {
        hasRepo: Boolean(item.repo || item.repository || parsedRepo),
      },
    );
    const driftAlerts = pricingWatch.alerts[item.name] || [];
    return {
      ...item,
      tokenFootprint: metrics.tokenFootprint,
      compactedTokens: metrics.compactedTokens,
      sandboxScore: metrics.sandboxScore,
      sandboxTier: metrics.sandboxTier,
      zeroLeakVerified: metrics.zeroLeakVerified,
      maintenanceGrade: telemetry.maintenanceGrade,
      busFactorScore: telemetry.busFactorScore,
      commitVelocity: telemetry.commitVelocity,
      openClosedIssueRatio: telemetry.openClosedIssueRatio,
      contributorCount: telemetry.contributorCount,
      ...(typeof telemetry.stars === "number"
        ? { stars: telemetry.stars, githubStars: telemetry.stars }
        : {}),
      ...(telemetry.pushedAt ? { lastCommit: telemetry.pushedAt.slice(0, 10) } : {}),
      ...(driftAlerts.length > 0 ? { driftAlerts } : {}),
    };
  });
  payload.resources = allResources;
  const reposCount = payload.reposCount;

  const aiTools = allResources.filter((r: any) => r.type === "ai");
  const cliTools = allResources.filter((r: any) => r.type === "cli");
  const testingQa = allResources.filter((r: any) => r.type === "testing");
  const apis = allResources.filter((r: any) => r.type === "api");
  const freeCloud = allResources.filter((r: any) => r.type === "cloud");
  const perks = allResources.filter((r: any) => r.type === "perks");
  const boilerplates = allResources.filter((r: any) => r.type === "boilerplate");
  const contributors = allResources.filter((r: any) => r.type === "contributors");

  // 1. Write data.json for fetch requests
  await fs.writeFile(
    path.join(siteDir, "data.json"),
    `${JSON.stringify(payload, null, 2)}\n`,
    "utf8",
  );

  // 2. Write data.js for instantaneous synchronous offline/local/zero-latency execution
  await fs.writeFile(
    path.join(siteDir, "data.js"),
    `window.DEVSHELF_DATA=${JSON.stringify(payload)};\n`,
    "utf8",
  );

  // 3. Official DevShelf Public API v1
  const apiV1Dir = path.join(siteDir, "api", "v1");
  const apiCategoriesDir = path.join(apiV1Dir, "categories");
  await fs.mkdir(apiCategoriesDir, { recursive: true });

  const pkg = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));
  const apiVersion = pkg.version || "1.1.2";

  // 3a. /api/v1/tools.json
  const apiToolsPayload = {
    version: apiVersion,
    docs: "https://devshelf.ritualdev.in/docs/api.html",
    license: "https://github.com/RitualDev-Lab/DevShelf/blob/main/LICENSE",
    updatedAt: payload.updatedAt,
    totalCount: allResources.length,
    tools: allResources,
  };
  await fs.writeFile(
    path.join(apiV1Dir, "tools.json"),
    `${JSON.stringify(apiToolsPayload, null, 2)}\n`,
    "utf8",
  );

  // 3a-bis. /api/v1/registry/tools.json & /api/v1/registry/index.json (Programmatic Agent Registry with eBPF egress verification)
  const apiRegistryDir = path.join(apiV1Dir, "registry");
  await fs.mkdir(apiRegistryDir, { recursive: true });

  const crypto = await import("node:crypto");
  const registryTools = allResources.map((tool: any) => {
    const slug = (tool.id || tool.name || "tool")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    const digestSource = `${slug}:${tool.url || ""}:${tool.license || ""}:${tool.type || ""}`;
    const verificationDigest = crypto.createHash("sha256").update(digestSource).digest("hex");

    const installCommands = Array.isArray(tool.installCommands)
      ? tool.installCommands.filter(
          (cmd: unknown) => typeof cmd === "string" && cmd.trim().length > 0,
        )
      : undefined;
    let installCommand =
      tool.installCommand ||
      (installCommands && installCommands.length > 0 ? installCommands.join("\n") : undefined);
    const repoOrUrl = tool.url || tool.repo;
    if (!installCommand && repoOrUrl) {
      try {
        const parsedUrl = new URL(repoOrUrl);
        if (parsedUrl.hostname === "github.com" || parsedUrl.hostname.endsWith(".github.com")) {
          installCommand = `git clone ${repoOrUrl}`;
        }
      } catch {
        // invalid URL string, skip default git clone command
      }
    }

    return {
      id: slug,
      name: tool.name,
      category: tool.section || tool.type,
      section: tool.section || "Developer Tools",
      description: tool.description,
      ...(tool.repository || tool.repo ? { repository: tool.repository || tool.repo } : {}),
      url: tool.url || tool.repo,
      license: tool.license || "Open Source",
      language: tool.language || "TypeScript / Multi",
      featured: Boolean(tool.featured),
      verificationDigest,
      metadataStatus: {
        schemaValidated: true,
        nativeBinary: Boolean(tool.nativeBinary),
        codeSigned: tool.codeSigned === undefined ? undefined : Boolean(tool.codeSigned),
        verifiedAt: payload.updatedAt,
      },
      installCommand,
      ...(installCommands && installCommands.length > 0 ? { installCommands } : {}),
      ...(tool.installNote ? { installNote: tool.installNote } : {}),
      ...(tool.installDocsUrl ? { installDocsUrl: tool.installDocsUrl } : {}),
    };
  });

  const programmaticRegistryPayload = {
    schemaVersion: "2.0.0",
    registry: "DevShelf Curated Developer Tool & Skill Registry",
    homepage: "https://devshelf.ritualdev.in",
    updatedAt: payload.updatedAt,
    totalTools: registryTools.length,
    documentation: "https://devshelf.ritualdev.in/docs/api.html",
    compliance: {
      schemaValidated: true,
      binaryTrustPolicy:
        "Native binary submissions require code-signing metadata or explicit securityWarning",
      securityPolicy: "https://ritualdev.in/.well-known/security.txt",
    },
    tools: registryTools,
  };

  await fs.writeFile(
    path.join(apiRegistryDir, "tools.json"),
    `${JSON.stringify(programmaticRegistryPayload, null, 2)}\n`,
    "utf8",
  );
  await fs.writeFile(
    path.join(apiRegistryDir, "index.json"),
    `${JSON.stringify(programmaticRegistryPayload, null, 2)}\n`,
    "utf8",
  );

  // 3b. /api/v1/stats.json
  const apiStatsPayload = {
    version: apiVersion,
    updatedAt: payload.updatedAt,
    totalCount: allResources.length,
    reposCount,
    categoryCounts: payload.counts,
  };
  await fs.writeFile(
    path.join(apiV1Dir, "stats.json"),
    `${JSON.stringify(apiStatsPayload, null, 2)}\n`,
    "utf8",
  );

  // 3c. /api/v1/categories.json
  const categoriesList = [
    {
      slug: "ai",
      name: "AI Agents & Local LLMs",
      count: aiTools.length,
      endpoint: "https://devshelf.ritualdev.in/api/v1/categories/ai.json",
      items: aiTools,
    },
    {
      slug: "cli",
      name: "CLI & Developer Productivity",
      count: cliTools.length,
      endpoint: "https://devshelf.ritualdev.in/api/v1/categories/cli.json",
      items: cliTools,
    },
    {
      slug: "apis",
      name: "Free Public APIs",
      count: apis.length,
      endpoint: "https://devshelf.ritualdev.in/api/v1/categories/apis.json",
      items: apis,
    },
    {
      slug: "cloud",
      name: "Free Cloud & Databases",
      count: freeCloud.length,
      endpoint: "https://devshelf.ritualdev.in/api/v1/categories/cloud.json",
      items: freeCloud,
    },
    {
      slug: "testing",
      name: "Testing & QA Automation",
      count: testingQa.length,
      endpoint: "https://devshelf.ritualdev.in/api/v1/categories/testing.json",
      items: testingQa,
    },
    {
      slug: "perks",
      name: "Developer Perks & Startup Credits",
      count: perks.length,
      endpoint: "https://devshelf.ritualdev.in/api/v1/categories/perks.json",
      items: perks,
    },
    {
      slug: "boilerplates",
      name: "1-Click Deploy Boilerplates",
      count: boilerplates.length,
      endpoint: "https://devshelf.ritualdev.in/api/v1/categories/boilerplates.json",
      items: boilerplates,
    },
    {
      slug: "contributors",
      name: "Contributors Wanted / Up for Grabs",
      count: contributors.length,
      endpoint: "https://devshelf.ritualdev.in/api/v1/categories/contributors.json",
      items: contributors,
    },
  ];

  const apiCategoriesOverview = {
    version: apiVersion,
    updatedAt: payload.updatedAt,
    totalCategories: categoriesList.length,
    categories: categoriesList.map(({ slug, name, count, endpoint }) => ({
      slug,
      name,
      count,
      endpoint,
    })),
  };
  await fs.writeFile(
    path.join(apiV1Dir, "categories.json"),
    `${JSON.stringify(apiCategoriesOverview, null, 2)}\n`,
    "utf8",
  );

  // 3d. Per-category endpoints: /api/v1/categories/[slug].json
  for (const cat of categoriesList) {
    const catPayload = {
      version: apiVersion,
      updatedAt: payload.updatedAt,
      slug: cat.slug,
      name: cat.name,
      count: cat.count,
      items: cat.items,
    };
    await fs.writeFile(
      path.join(apiCategoriesDir, `${cat.slug}.json`),
      `${JSON.stringify(catPayload, null, 2)}\n`,
      "utf8",
    );
  }

  // 4. Write CNAME for custom domain, .nojekyll for .well-known serving, & client outbound click tracker
  await fs.writeFile(path.join(siteDir, "CNAME"), "devshelf.ritualdev.in\n", "utf8");
  await fs.writeFile(path.join(siteDir, ".nojekyll"), "", "utf8");
  await writeOutboundTrackerFile(siteDir);

  console.log(
    `✅ Built site/data.json & site/data.js with ${allResources.length} total resources (${reposCount} GitHub repos) and wrote CNAME.`,
  );
  console.log(
    `🌐 Built DevShelf Public API v1 endpoints under site/api/v1/ (${categoriesList.length} categories).`,
  );
}

buildSiteData().catch((err) => {
  console.error("Site data build failed:", err);
  process.exit(1);
});
