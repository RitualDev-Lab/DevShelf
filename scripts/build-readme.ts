import fs from "node:fs/promises";
import path from "node:path";

const BT = "```";
const B = "`";

function escapeMarkdown(text: string | undefined): string {
  if (!text) return "";
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ").trim();
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

function groupByCategory<T extends { category?: string; language?: string }>(
  items: T[],
  fallbackKey: keyof T = "category",
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const rawCat = (item[fallbackKey] as string) || item.category || "General";
    const cat = rawCat.trim();
    if (!map.has(cat)) {
      map.set(cat, []);
    }
    map.get(cat)?.push(item);
  }
  const sorted = new Map([...map.entries()].sort((a, b) => a[0].localeCompare(b[0])));
  return sorted;
}

function buildCategoryNav(categories: string[]): string {
  const links = categories.map((cat) => `[${cat}](#${slugify(cat)})`);
  return `**Jump to Subcategory:**\n${links.join(" • ")}\n\n---`;
}

async function build() {
  const root = process.cwd();
  const shelfDir = path.join(root, "shelf");
  const docsDir = path.join(root, "docs");

  await fs.mkdir(docsDir, { recursive: true });

  const readJson = async (filename: string) => {
    const raw = await fs.readFile(path.join(shelfDir, filename), "utf8");
    return JSON.parse(raw.replace(/^\uFEFF/, ""));
  };

  const apis = await readJson("apis.json");
  const aiTools = await readJson("ai-tools.json");
  const cliTools = await readJson("cli-tools.json");
  const testingQa = await readJson("testing-qa.json");
  const freeCloud = await readJson("free-cloud.json");
  const contributors = await readJson("contributors-wanted.json");
  const perks = await readJson("perks.json");
  const boilerplates = await readJson("boilerplates.json");

  const totalItems =
    apis.length +
    aiTools.length +
    cliTools.length +
    testingQa.length +
    freeCloud.length +
    contributors.length +
    perks.length +
    boilerplates.length;

  const topNav =
    "[← Back to Main Directory](../README.md) • [🌐 Live Search App](https://devshelf.ritualdev.in) • [➕ Submit New Resource](../README.md#-how-to-submit-your-project-or-api)";

  // =========================================================================
  // 1. docs/apis.md
  // =========================================================================
  {
    const groups = groupByCategory(apis);
    const catNames = [...groups.keys()];
    let md = "# 🌐 Free & Public APIs\n\n";
    md +=
      "> Curated public APIs with 100% free tiers, zero paywalls, and high uptime reliability.\n\n";
    md += `${topNav}\n\n`;
    md += `[![Total APIs](https://img.shields.io/badge/APIs-${apis.length}_Curated-blueviolet?style=for-the-badge)](https://devshelf.ritualdev.in)\n\n`;
    md += `${buildCategoryNav(catNames)}\n\n`;

    for (const [cat, items] of groups) {
      const slug = slugify(cat);
      md += `### <a id="${slug}"></a>${cat} (${items.length})\n\n`;
      md += "| API & URL | Auth | Rate Limit | Description |\n";
      md += "| :--- | :---: | :---: | :--- |\n";
      for (const api of items) {
        const authBadge = api.auth === "No Key" ? "🟢 No Key" : "🔑 Free Key";
        md += `| [**${escapeMarkdown(api.name)}**](${api.url}) | ${authBadge} | ${B}${escapeMarkdown(api.rateLimit)}${B} | ${escapeMarkdown(api.description)} |\n`;
      }
      md += "\n";
    }

    await fs.writeFile(path.join(docsDir, "apis.md"), md, "utf8");
  }

  // =========================================================================
  // 2. docs/ai-tools.md
  // =========================================================================
  {
    const groups = groupByCategory(aiTools);
    const catNames = [...groups.keys()];
    let md = "# 🤖 AI Agents & Local LLM Tools\n\n";
    md +=
      "> Open-source AI frameworks, local model runtimes, coding assistants, and autonomous agent systems.\n\n";
    md += `${topNav}\n\n`;
    md += `[![Total AI Tools](https://img.shields.io/badge/AI_Tools-${aiTools.length}_Curated-blueviolet?style=for-the-badge)](https://devshelf.ritualdev.in)\n\n`;
    md += `${buildCategoryNav(catNames)}\n\n`;

    for (const [cat, items] of groups) {
      const slug = slugify(cat);
      md += `### <a id="${slug}"></a>${cat} (${items.length})\n\n`;
      md += "| Tool | Language | License | Description | Links |\n";
      md += "| :--- | :---: | :---: | :--- | :---: |\n";
      for (const tool of items) {
        const feat = tool.featured ? "⭐ " : "";
        const affiliated = (tool as any).firstParty
          ? " <br/><sub>*(RitualDev Affiliated)*</sub>"
          : "";
        md += `| [**${feat}${escapeMarkdown(tool.name)}**](${tool.repo})${affiliated} | ${B}${escapeMarkdown(tool.language)}${B} | ${B}${escapeMarkdown(tool.license)}${B} | ${escapeMarkdown(tool.description)} | [GitHub](${tool.repo}) |\n`;
      }
      md += "\n";
    }

    await fs.writeFile(path.join(docsDir, "ai-tools.md"), md, "utf8");
  }

  // =========================================================================
  // 3. docs/cli-tools.md
  // =========================================================================
  {
    const groups = groupByCategory(cliTools);
    const catNames = [...groups.keys()];
    let md = "# ⚡ CLI & Productivity Tools\n\n";
    md +=
      "> High-speed terminal utilities, Git workflow boosters, container managers, and developer productivity enhancers.\n\n";
    md += `${topNav}\n\n`;
    md += `[![Total CLI Tools](https://img.shields.io/badge/CLI_Tools-${cliTools.length}_Curated-blueviolet?style=for-the-badge)](https://devshelf.ritualdev.in)\n\n`;
    md += `${buildCategoryNav(catNames)}\n\n`;

    for (const [cat, items] of groups) {
      const slug = slugify(cat);
      md += `### <a id="${slug}"></a>${cat} (${items.length})\n\n`;
      md += "| Tool | Language | License | Description | Links |\n";
      md += "| :--- | :---: | :---: | :--- | :---: |\n";
      for (const tool of items) {
        const feat = tool.featured ? "⭐ " : "";
        const affiliated = (tool as any).firstParty
          ? " <br/><sub>*(RitualDev Affiliated)*</sub>"
          : "";
        md += `| [**${feat}${escapeMarkdown(tool.name)}**](${tool.repo})${affiliated} | ${B}${escapeMarkdown(tool.language)}${B} | ${B}${escapeMarkdown(tool.license)}${B} | ${escapeMarkdown(tool.description)} | [GitHub](${tool.repo}) |\n`;
      }
      md += "\n";
    }

    await fs.writeFile(path.join(docsDir, "cli-tools.md"), md, "utf8");
  }

  // =========================================================================
  // 4. docs/testing-qa.md
  // =========================================================================
  {
    const groups = groupByCategory(testingQa);
    const catNames = [...groups.keys()];
    let md = "# 🧪 Testing & QA Reliability\n\n";
    md +=
      "> End-to-end testing runners, mock servers, contract validation, security auditing, and test automation.\n\n";
    md += `${topNav}\n\n`;
    md += `[![Total Testing Tools](https://img.shields.io/badge/Testing_Tools-${testingQa.length}_Curated-blueviolet?style=for-the-badge)](https://devshelf.ritualdev.in)\n\n`;
    md += `${buildCategoryNav(catNames)}\n\n`;

    for (const [cat, items] of groups) {
      const slug = slugify(cat);
      md += `### <a id="${slug}"></a>${cat} (${items.length})\n\n`;
      md += "| Tool | Language | License | Description | Links |\n";
      md += "| :--- | :---: | :---: | :--- | :---: |\n";
      for (const tool of items) {
        const feat = tool.featured ? "⭐ " : "";
        const affiliated = (tool as any).firstParty
          ? " <br/><sub>*(RitualDev Affiliated)*</sub>"
          : "";
        md += `| [**${feat}${escapeMarkdown(tool.name)}**](${tool.repo})${affiliated} | ${B}${escapeMarkdown(tool.language)}${B} | ${B}${escapeMarkdown(tool.license)}${B} | ${escapeMarkdown(tool.description)} | [GitHub](${tool.repo}) |\n`;
      }
      md += "\n";
    }

    await fs.writeFile(path.join(docsDir, "testing-qa.md"), md, "utf8");
  }

  // =========================================================================
  // 5. docs/free-cloud.md
  // =========================================================================
  {
    const groups = groupByCategory(freeCloud);
    const catNames = [...groups.keys()];
    let md = "# ☁️ Free Cloud & Developer Tiers\n\n";
    md +=
      "> Generous zero-dollar free tiers for databases, authentication, serverless compute, object storage, and observability.\n\n";
    md += `${topNav}\n\n`;
    md += `[![Total Free Cloud](https://img.shields.io/badge/Free_Cloud-${freeCloud.length}_Curated-blueviolet?style=for-the-badge)](https://devshelf.ritualdev.in)\n\n`;
    md += `${buildCategoryNav(catNames)}\n\n`;

    for (const [cat, items] of groups) {
      const slug = slugify(cat);
      md += `### <a id="${slug}"></a>${cat} (${items.length})\n\n`;
      md += "| Service | Free Tier Allowance | Description | Links |\n";
      md += "| :--- | :--- | :--- | :---: |\n";
      for (const cloud of items) {
        md += `| [**${escapeMarkdown(cloud.name)}**](${cloud.url}) | ${B}${escapeMarkdown(cloud.freeTier)}${B} | ${escapeMarkdown(cloud.description)} | [Explore](${cloud.url}) |\n`;
      }
      md += "\n";
    }

    await fs.writeFile(path.join(docsDir, "free-cloud.md"), md, "utf8");
  }

  // =========================================================================
  // 6. docs/contributors-wanted.md
  // =========================================================================
  {
    const groups = groupByCategory(contributors);
    const catNames = [...groups.keys()];
    let md = `# 🤝 Contributors Wanted ("Up for Grabs")\n\n`;
    md +=
      "> Active open-source repositories welcoming new contributors with curated Good First Issues and starter tasks.\n\n";
    md += `${topNav}\n\n`;
    md += `[![Open Projects](https://img.shields.io/badge/Projects-${contributors.length}_Seeking_Contributors-brightgreen?style=for-the-badge)](https://devshelf.ritualdev.in)\n\n`;
    md += `${buildCategoryNav(catNames)}\n\n`;

    for (const [cat, items] of groups) {
      const slug = slugify(cat);
      md += `### <a id="${slug}"></a>${cat} (${items.length})\n\n`;
      md += "| Project | Language | Seeking Contributions For | Good First Issues | Repo |\n";
      md += "| :--- | :---: | :--- | :---: | :---: |\n";
      for (const item of items) {
        md += `| [**${escapeMarkdown(item.name)}**](${item.repo}) | ${B}${escapeMarkdown(item.language)}${B} | ${escapeMarkdown(item.seeking)} | [Browse Issues](${item.goodFirstIssues}) | [GitHub](${item.repo}) |\n`;
      }
      md += "\n";
    }

    await fs.writeFile(path.join(docsDir, "contributors-wanted.md"), md, "utf8");
  }

  // =========================================================================
  // 7. docs/perks.md
  // =========================================================================
  {
    const groups = groupByCategory(perks);
    const catNames = [...groups.keys()];
    let md = "# 🎁 Developer Discounts & Startup Perks\n\n";
    md +=
      "> Free cloud credits, software sponsorships, student packs, and startup program perks for builders and indie teams.\n\n";
    md += `${topNav}\n\n`;
    md += `[![Total Perks](https://img.shields.io/badge/Perks-${perks.length}_Curated-blueviolet?style=for-the-badge)](https://devshelf.ritualdev.in)\n\n`;
    md += `${buildCategoryNav(catNames)}\n\n`;

    for (const [cat, items] of groups) {
      const slug = slugify(cat);
      md += `### <a id="${slug}"></a>${cat} (${items.length})\n\n`;
      md += "| Perk & Provider | Value & Benefits | Eligibility | Links |\n";
      md += "| :--- | :--- | :--- | :---: |\n";
      for (const perk of items) {
        md += `| [**${escapeMarkdown(perk.name)}**](${perk.url}) | 🎁 **${escapeMarkdown(perk.perkValue)}** | ${escapeMarkdown(perk.eligibility)} | [Claim Perk](${perk.url}) |\n`;
      }
      md += "\n";
    }

    await fs.writeFile(path.join(docsDir, "perks.md"), md, "utf8");
  }

  // =========================================================================
  // 8. docs/boilerplates.md
  // =========================================================================
  {
    const groups = groupByCategory(boilerplates);
    const catNames = [...groups.keys()];
    let md = "# 🚀 One-Click Deployment Boilerplates\n\n";
    md +=
      "> Production-ready templates, starter kits, and server setups deployable in 1 click to zero-cost cloud tiers.\n\n";
    md += `${topNav}\n\n`;
    md += `[![Total Boilerplates](https://img.shields.io/badge/Boilerplates-${boilerplates.length}_Curated-blueviolet?style=for-the-badge)](https://devshelf.ritualdev.in)\n\n`;
    md += `${buildCategoryNav(catNames)}\n\n`;

    for (const [cat, items] of groups) {
      const slug = slugify(cat);
      md += `### <a id="${slug}"></a>${cat} (${items.length})\n\n`;
      md +=
        "| Template & Repository | Platform | 1-Click Deploy | Free Tier Cost | Description |\n";
      md += "| :--- | :---: | :---: | :---: | :--- |\n";
      for (const b of items) {
        md += `| [**${escapeMarkdown(b.name)}**](${b.repo}) | **${escapeMarkdown(b.platform)}** | [🚀 **Deploy**](${b.deployUrl}) | ${B}${escapeMarkdown(b.freeTierCost)}${B} | ${escapeMarkdown(b.description || "")} |\n`;
      }
      md += "\n";
    }

    await fs.writeFile(path.join(docsDir, "boilerplates.md"), md, "utf8");
  }

  // =========================================================================
  // ROOT README.md: The Curated Directory Hub
  // =========================================================================
  const milestone = `${Math.floor(totalItems / 10) * 10}+`;
  const md = `# DevShelf

**A CI-audited, zero-paywall directory of ${totalItems} developer tools, free APIs, and MCP servers — searchable in your terminal, browser, or inside Claude/Cursor via MCP.**

[![CI](https://github.com/RitualDev-Lab/DevShelf/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/RitualDev-Lab/DevShelf/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@ritualdev-lab/devshelf.svg?style=flat-square&color=cb3837)](https://www.npmjs.com/package/@ritualdev-lab/devshelf)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-Add_Your_Tool_in_5_Lines-brightgreen.svg?style=flat-square)](#-how-to-submit-your-project-or-api)

No link rot. No "14-day free trial" bait. Unsigned native binaries are explicitly flagged by automated CI policy checks.

### Try it in 5 seconds

- **Supported Runtimes & Platforms:** Node.js ${B}>= 20.0.0${B} on Linux, macOS, and Windows.
- **Install vs Zero-Install:** Run once with ${B}npx @ritualdev-lab/devshelf search "postgres"${B}, install globally (${B}npm install -g @ritualdev-lab/devshelf${B}), or wire as a project MCP config.

${BT}bash
# Search ${totalItems} CI-audited tools directly from your terminal
npx @ritualdev-lab/devshelf search "postgres"

# Minimal Claude Desktop / Cursor MCP config (~/.cursor/mcp.json):
# { "mcpServers": { "devshelf": { "command": "npx", "args": ["-y", "@ritualdev-lab/devshelf", "mcp"] } } }
${BT}

${BT}text
$ npx @ritualdev-lab/devshelf search "postgres"
📚 DevShelf CLI — ${totalItems} Curated Tools (CI Link & Binary-Trust Audited)

[1] Neon (Database / Serverless)
    Serverless Postgres with branching and free tier (0.5 GB storage)
    https://neon.tech

[2] Supabase (Database & BaaS)
    Open-source Postgres platform with Auth, Storage & Edge Functions
    https://supabase.com
${BT}

<p align="center">
  <img src="assets/demo.gif" alt="DevShelf Live Terminal Demo" width="820" />
</p>

> Recorded with [Charm VHS](https://github.com/charmbracelet/vhs) from [\`assets/demo.tape\`](assets/demo.tape).

### Built an open-source CLI, API, or MCP server? Add it in a 5-line JSON PR

DevShelf is community-curated. Every merged PR automatically publishes your tool to the terminal CLI, the [public JSON API](https://devshelf.ritualdev.in/api/v1/tools.json), the MCP server, and a live dossier page on [devshelf.ritualdev.in](https://devshelf.ritualdev.in).

> **🤖 Submitting an MCP server?** Submit on **[MCPShelf](https://mcp.ritualdev.in/submit.html)** first ([30s GitHub Form →](https://github.com/RitualDev-Lab/MCPShelf/issues/new?template=mcp_server_submission.yml)) — it auto-generates Cursor/Claude/VS Code 1-click install links, calculates your 5-factor Security Trust Score (plus Verified README badge & free 14-day Spotlight), and syncs verified servers into **DevShelf** automatically via \`cross-sync-devshelf.yml\`.

1. Fork this repo and add one JSON entry to the matching file under \`shelf/\` (e.g. \`shelf/cli-tools.json\` or \`shelf/ai-llms.json\`).
2. Open a PR — our automated validator checks schema, live HTTPS reachability, and binary code-signing metadata in seconds.

[Web Directory](https://devshelf.ritualdev.in) · [Public JSON API](https://devshelf.ritualdev.in/api/v1/tools.json) · [Submit Your Tool](#-how-to-submit-your-project-or-api) · [MCP Setup](docs/mcp.md)

| 🌐 Free APIs | 🤖 AI & LLMs | ⚡ CLI Tools | 🧪 Testing & QA | ☁️ Free Cloud | 🤝 Up for Grabs | 🎁 Dev Perks | 🚀 1-Click Deploys |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| \`${apis.length}\` | \`${aiTools.length}\` | \`${cliTools.length}\` | \`${testingQa.length}\` | \`${freeCloud.length}\` | \`${contributors.length}\` | \`${perks.length}\` | \`${boilerplates.length}\` |

---

## 🥊 Comparison: Why DevShelf Beats Legacy "Awesome Lists"

Most developer resource lists (*public-apis*, *free-for-dev*) suffer from link rot, abandoned projects, and sneaky "free 14-day trials". DevShelf solves this with **3 unfair advantages**:

| Dimension | 🧟 Static Awesome Lists & Repos | 🚀 DevShelf |
| :--- | :--- | :--- |
| **Endpoint Health** | 40%+ broken links & dead APIs sitting for years | 🛡️ **Automated CI Health Checks** ping every endpoint continuously |
| **Trial-Bait Protection** | Riddled with "14-day trials" & bait-and-switch pricing | 🚫 **Strict Zero-Paywall Audit** &mdash; 100% free forever tiers or MIT/Apache FOSS |
| **Developer Access** | Read-only markdown tables; constant browser tab flipping | ⚡ **Zero-Install CLI (${B}npx devshelf${B})** & fuzzy TUI right in your terminal |
| **AI Agent Native** | None (manual copying and pasting into chat) | 🤖 **Official MCP Server (${B}npx -y @ritualdev-lab/devshelf mcp${B})** for Claude, Cursor, & Zed |
| **Data Programmability** | Static markdown formatting | 📡 **Free CORS JSON REST API (${B}/api/v1/tools.json${B})** with no keys needed |
| **Creator Backing** | Submissions sit unreviewed for months with zero recognition | 📢 **Social Amplification Guarantee** &mdash; merged tools get featured on X & LinkedIn |

---

## ✨ Features: Independent Verification & Freshness Architecture

DevShelf does not rely on subjective claims or stale markdown lists. Catalog integrity is grounded in three separate, automated verification tiers and an explicit sponsor transparency policy:

1. 🌐 **Reachable Web Endpoint (${B}lastCheckedAt${B})**
   - Automated HTTP probe and DNS resolution tests tracking 200 OK and canonical 301/308 redirects.
   - Resilient against Cloudflare / Vercel anti-bot challenge false-positives.
   - Enforces an automated **14-day grace period** before any broken URL enters sunset delisting.

2. 🔌 **Working API & Service Health (${B}lastVerifiedAt${B})**
   - Automated endpoint connectivity and payload validation for public APIs and developer services.
   - Ensures mock APIs, inference endpoints, and tool APIs return parseable data matching their schemas.

3. 💳 **Verified Zero-Paywall & Pricing Policy (${B}pricingVerifiedAt${B})**
   - Automated regex and human audit heuristic scans for trial-bait detection.
   - Enforces permanent free access: mandatory upfront credit cards or expiring 14-day trial traps are rejected.

4. 🎖️ **Sponsor & Partner Independence Disclosure**
   - **Editorial Independence**: Sponsored partner tools, directory spotlight slots, and patron badges are strictly labeled with ${B}[Sponsored]${B} or ${B}[Patron Backed]${B} tags.
   - **Sponsoring does not bypass audits**: Sponsored tools must meet the exact same reachability and zero-paywall criteria as organic entries.
   - Organic search rankings, categorization, and recommendation algorithms remain 100% unbiased.

---

## ⚙️ Configuration: Official MCP Server for AI Agents

Turn your AI coding assistant into a free developer tool & API search engine! DevShelf implements the official **Model Context Protocol (MCP)** over stdio:

${BT}bash
# 1-Line Install for Claude Desktop via Smithery
npx -y @smithery/cli install devshelf-mcp --client claude

# Or run stdio server directly for Cursor, Claude Desktop, Windsurf, or Zed
npx -y @ritualdev-lab/devshelf mcp
${BT}

### 1-Click Cursor Configuration (${B}.cursor/mcp.json${B})
${BT}json
{
  "mcpServers": {
    "devshelf": {
      "command": "npx",
      "args": ["-y", "@ritualdev-lab/devshelf", "mcp"]
    }
  }
}
${BT}

👉 **[Read Full MCP Setup Guide for Claude Desktop, Cursor, Windsurf & Zed →](docs/mcp.md)**

---

## ⚡ DevShelf CLI & Terminal Discovery

Stay in flow without leaving your terminal. DevShelf includes an interactive fuzzy TUI and fast CLI utilities:

${BT}bash
# Launch interactive Terminal UI (fuzzy search, category browsing, and 1-click open)
npx devshelf

# Instant search across all ${milestone} curated resources
npx devshelf search "postgres"
npx devshelf search "auth" --open

# Get your daily open-source discovery (add to ~/.zshrc or ~/.bashrc)
npx devshelf daily --quiet

# Find open-source projects actively seeking contributors & starter issues
npx devshelf contribute "rust"

# Discover a random resource for inspiration
npx devshelf random

# View live catalog telemetry and counts
npx devshelf stats
${BT}

---

## 📂 Browse Catalog by Category

Explore our curated collections of **${totalItems}+ zero-paywall developer tools**, categorized into dedicated guides with subcategory indexing:

| Category | Resources | Description & Subcategories | Guide |
| :--- | :---: | :--- | :---: |
| 🌐 **Free & Public APIs** | **${apis.length}** | Weather, Finance, Mock/Dev APIs, Geocoding, AI/ML, Media, Entertainment | [**Browse APIs →**](docs/apis.md) |
| 🤖 **AI Agents & Local LLMs** | **${aiTools.length}** | Local LLM Runtimes, Autonomous Agents, Coding Assistants, Orchestration | [**Browse AI Tools →**](docs/ai-tools.md) |
| ⚡ **CLI & Productivity Tools** | **${cliTools.length}** | Terminal Utilities, Git Power Tools, Docker & DevOps, Benchmarking, DBs | [**Browse CLI Tools →**](docs/cli-tools.md) |
| 🧪 **Testing & QA Reliability** | **${testingQa.length}** | E2E Testing, Mock Servers, Contract Testing, Security Auditing, Performance | [**Browse Testing Tools →**](docs/testing-qa.md) |
| ☁️ **Free Cloud & Developer Tiers** | **${freeCloud.length}** | Databases, Auth & Identity, Serverless Compute, Object Storage, Email, APM | [**Browse Cloud Tiers →**](docs/free-cloud.md) |
| 🤝 **Contributors Wanted** | **${contributors.length}** | Active open-source repos with curated Good First Issues and starter tasks | [**Browse Projects →**](docs/contributors-wanted.md) |
| 🎁 **Developer Discounts & Perks** | **${perks.length}** | Cloud credits, free IDE licenses, student packs, open-source sponsorships | [**Browse Perks →**](docs/perks.md) |
| 🚀 **1-Click Deploys & Boilerplates** | **${boilerplates.length}** | Full-Stack templates, SaaS starters, BaaS, microservices deployable in 1 click | [**Browse Boilerplates →**](docs/boilerplates.md) |

---

## 🔥 Featured Spotlight & Tools of the Week

> Every week, we highlight outstanding open-source utilities, developer gems, and community submissions.

| Project | Category | Highlights | Links |
| :--- | :--- | :--- | :---: |
| **AgentShield** | AI Agent Security | Sub-0.10ms Linux eBPF/Landlock kernel sandbox & zero-leak secret redactor for autonomous coding agents. | [GitHub](https://github.com/RitualDev-Lab/AgentShield) |
| **DBShield** | Database Guardrails | Wire-level SQL proxy with lock-free dry-run rollbacks, PII masking, and Slack/Teams human approval gates. | [GitHub](https://github.com/RitualDev-Lab/DBShield) |
| **SkillPrism** | AI Context & FinOps | JIT semantic MCP tool compaction stacked with prompt caching for 98%+ prompt token reduction. | [GitHub](https://github.com/RitualDev-Lab/SkillPrism) |
| **Ollama** | Local AI & Inference | Run Llama 3.3, Mistral, Qwen, and custom models locally with a simple CLI and REST API. | [GitHub](https://github.com/ollama/ollama) |
| **Bruno** | API Testing & Exploration | Fast, git-friendly open-source API client storing collections directly in your repo in plain text. | [GitHub](https://github.com/usebruno/bruno) |
| **PocketBase** | Databases & BaaS | Open-source backend in 1 single binary file with embedded SQLite, realtime subscriptions, and auth. | [Website](https://pocketbase.io) |

---

## 🚀 Social Amplification Guarantee

> [!IMPORTANT]
> ### 📢 We Promote Your Project When You Get Listed!
> Building great developer tools is hard. Getting discovered is even harder.  
> **When your tool, API, or project is accepted and merged into DevShelf:**
> 1. **🌟 Social Media Spotlight**: We publish a dedicated shoutout post about your project on **X (Twitter)** and **LinkedIn** via the RitualDev Lab channels.
> 2. **🌐 Permanent Web Directory Inclusion**: Your tool is permanently listed in our live search index at [devshelf.ritualdev.in](https://devshelf.ritualdev.in).
> 3. **🔗 High-Quality Backlink**: Guaranteed direct dofollow backlink to your GitHub repository or documentation.

---

## 🎖️ "Featured on DevShelf" Badges

Are you listed on DevShelf? Display an official badge on your project's ${B}README.md${B} to show off your community verification:

### Style 1: Modern Purple (Recommended)
[![Featured on DevShelf](https://img.shields.io/badge/Featured%20on-DevShelf-7928CA?style=for-the-badge&logo=googlechrome&logoColor=white)](https://devshelf.ritualdev.in/)

${BT}markdown
[![Featured on DevShelf](https://img.shields.io/badge/Featured%20on-DevShelf-7928CA?style=for-the-badge&logo=googlechrome&logoColor=white)](https://devshelf.ritualdev.in/)
${BT}

### Style 2: Cyberpunk Neon Cyan
[![Featured on DevShelf](https://img.shields.io/badge/DevShelf-Curated%20Resource-00E5FF?style=for-the-badge&logo=github&logoColor=black)](https://devshelf.ritualdev.in/)

${BT}markdown
[![Featured on DevShelf](https://img.shields.io/badge/DevShelf-Curated%20Resource-00E5FF?style=for-the-badge&logo=github&logoColor=black)](https://devshelf.ritualdev.in/)
${BT}

### Style 3: Minimal Flat Square
[![Featured on DevShelf](https://img.shields.io/badge/Featured%20on-DevShelf-blueviolet?style=flat-square&logo=googlechrome&logoColor=white)](https://devshelf.ritualdev.in/)

${BT}markdown
[![Featured on DevShelf](https://img.shields.io/badge/Featured%20on-DevShelf-blueviolet?style=flat-square&logo=googlechrome&logoColor=white)](https://devshelf.ritualdev.in/)
${BT}

---

## ⚡ DevShelf Public REST API (v1)

DevShelf is backed by a 100% free, CORS-enabled, static public REST API with zero rate-limiting or registration requirements:

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| **[${B}/api/v1/tools.json${B}](https://devshelf.ritualdev.in/api/v1/tools.json)** | ${B}GET${B} | All ${milestone} curated developer tools, APIs, and AI models |
| **[${B}/api/v1/stats.json${B}](https://devshelf.ritualdev.in/api/v1/stats.json)** | ${B}GET${B} | Catalog telemetry, repo counts, and category breakdowns |
| **[${B}/api/v1/categories.json${B}](https://devshelf.ritualdev.in/api/v1/categories.json)** | ${B}GET${B} | Category listing and dedicated JSON endpoints |

👉 **Read the complete [API Documentation & Code Samples (TypeScript, Python, cURL) →](docs/api.md)**

---

## 🧩 IDE & Launcher Extensions

Query and explore ${milestone} free developer tools directly within your workflow:

- **[Raycast Extension](extensions/raycast/)** &mdash; Instant tool search & random gem picker from your desktop spotlight (${B}Cmd+Shift+B${B} to copy badges).
- **[VS Code Extension](extensions/vscode/)** &mdash; Command Palette integration (${B}Ctrl+Shift+P${B} -> ${B}DevShelf: Search${B}).
- 👉 **[Read Extension Guides & Installation →](docs/extensions.md)**

---

## 🎃 Hacktoberfest 2026

DevShelf is proud to participate in **Hacktoberfest 2026**! We welcome beginner and experienced open-source contributors with automated PR validation and prompt reviews:

- 🍁 **[Read Hacktoberfest Guide & Standards →](HACKTOBERFEST.md)**
- 🚀 **[Claim a Starter Issue →](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=08_hacktoberfest_task.yml)**

---

## 👥 Team & Contributors

DevShelf is initiated by the team at [RitualDev Lab](https://github.com/RitualDev-Lab) and expanded by the global open-source community.

### 🛡️ Core Team & Maintainers

<table align="center">
  <tr>
    <td align="center" width="180">
      <a href="https://github.com/divyanshujethi">
        <img src="https://github.com/divyanshujethi.png" width="80" style="border-radius: 50%;" alt="Divyanshu Jethi"/><br />
        <sub><b>Divyanshu Jethi</b></sub>
      </a><br />
      <sub>🚀 Founder & Lead</sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/Sakshisharma1616">
        <img src="https://github.com/Sakshisharma1616.png" width="80" style="border-radius: 50%;" alt="Sakshi Sharma"/><br />
        <sub><b>Sakshi Sharma</b></sub>
      </a><br />
      <sub>🎨 Core Maintainer & Product</sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/Ritual-Dev-Git">
        <img src="https://github.com/Ritual-Dev-Git.png" width="80" style="border-radius: 50%;" alt="RitualDev"/><br />
        <sub><b>RitualDev</b></sub>
      </a><br />
      <sub>⚙️ Core Maintainer & Infra</sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/Divyanshu-hub-dotcom">
        <img src="https://github.com/Divyanshu-hub-dotcom.png" width="80" style="border-radius: 50%;" alt="Divyanshu-hub-dotcom"/><br />
        <sub><b>Divyanshu-hub-dotcom</b></sub>
      </a><br />
      <sub>🛠️ Core Member</sub>
    </td>
    <td align="center" width="180">
      <a href="https://github.com/ayushxx01">
        <img src="https://github.com/ayushxx01.png" width="80" style="border-radius: 50%;" alt="Ayush"/><br />
        <sub><b>Ayush</b></sub>
      </a><br />
      <sub>🛡️ Core Maintainer & Triage</sub>
    </td>
  </tr>
</table>

### 🌟 Community Contributors & Builders

<table align="center">
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/Voyagerroc-Lab">
        <img src="https://api.dicebear.com/7.x/identicon/png?seed=Voyagerroc-Lab" width="70" style="border-radius: 50%;" alt="Voyagerroc-Lab"/><br />
        <sub><b>Voyagerroc-Lab</b></sub>
      </a><br />
      <sub>🔤 Coding Fonts (PR #35)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/ayushxx01">
        <img src="https://github.com/ayushxx01.png" width="70" style="border-radius: 50%;" alt="ayushxx01"/><br />
        <sub><b>ayushxx01</b></sub>
      </a><br />
      <sub>🐶 Dog API (PR #36)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/pranshuchittora">
        <img src="https://github.com/pranshuchittora.png" width="70" style="border-radius: 50%;" alt="pranshuchittora"/><br />
        <sub><b>pranshuchittora</b></sub>
      </a><br />
      <sub>🧪 Agent QA (PR #37)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/KRISHNAMMurarka">
        <img src="https://github.com/KRISHNAMMurarka.png" width="70" style="border-radius: 50%;" alt="KRISHNAMMurarka"/><br />
        <sub><b>KRISHNAMMurarka</b></sub>
      </a><br />
      <sub>⚡ Budget Gate (PR #41)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/louis030195">
        <img src="https://github.com/louis030195.png" width="70" style="border-radius: 50%;" alt="louis030195"/><br />
        <sub><b>louis030195</b></sub>
      </a><br />
      <sub>🧠 Hyperconsciousness (PR #44)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/deiucanta">
        <img src="https://github.com/deiucanta.png" width="70" style="border-radius: 50%;" alt="deiucanta"/><br />
        <sub><b>deiucanta</b></sub>
      </a><br />
      <sub>🖥️ Easypanel (PR #56)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/mahdi-salmanzade">
        <img src="https://github.com/mahdi-salmanzade.png" width="70" style="border-radius: 50%;" alt="mahdi-salmanzade"/><br />
        <sub><b>mahdi-salmanzade</b></sub>
      </a><br />
      <sub>🇦🇪 MCP Dubai (PR #53)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/BlueSkyID666">
        <img src="https://github.com/BlueSkyID666.png" width="70" style="border-radius: 50%;" alt="BlueSkyID666"/><br />
        <sub><b>BlueSkyID666</b></sub>
      </a><br />
      <sub>🎬 OrkasVideoStudio (PR #55)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/yannickmonney">
        <img src="https://github.com/yannickmonney.png" width="70" style="border-radius: 50%;" alt="yannickmonney"/><br />
        <sub><b>yannickmonney</b></sub>
      </a><br />
      <sub>📜 Tale (PR #59)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/Eigenwise">
        <img src="https://github.com/Eigenwise.png" width="70" style="border-radius: 50%;" alt="Eigenwise"/><br />
        <sub><b>Eigenwise</b></sub>
      </a><br />
      <sub>🛠️ Toolshed (PR #61)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/foklepoint">
        <img src="https://github.com/foklepoint.png" width="70" style="border-radius: 50%;" alt="foklepoint"/><br />
        <sub><b>foklepoint</b></sub>
      </a><br />
      <sub>⚖️ Court Rules (PR #63)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/stefanautomateed">
        <img src="https://github.com/stefanautomateed.png" width="70" style="border-radius: 50%;" alt="stefanautomateed"/><br />
        <sub><b>stefanautomateed</b></sub>
      </a><br />
      <sub>🚢 Shipvela (PR #65)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/zealous1">
        <img src="https://github.com/zealous1.png" width="70" style="border-radius: 50%;" alt="zealous1"/><br />
        <sub><b>zealous1</b></sub>
      </a><br />
      <sub>🎬 Arcmira (PR #67, #124-#126)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/jeshuadomingo-byte">
        <img src="https://github.com/jeshuadomingo-byte.png" width="70" style="border-radius: 50%;" alt="jeshuadomingo-byte"/><br />
        <sub><b>jeshuadomingo-byte</b></sub>
      </a><br />
      <sub>💬 Caption-Pack (PR #68)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/Jamailar">
        <img src="https://github.com/Jamailar.png" width="70" style="border-radius: 50%;" alt="Jamailar"/><br />
        <sub><b>Jamailar</b></sub>
      </a><br />
      <sub>⚡ LeanFPS (#70)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/Shaisolaris">
        <img src="https://github.com/Shaisolaris.png" width="70" style="border-radius: 50%;" alt="Shaisolaris"/><br />
        <sub><b>Shaisolaris</b></sub>
      </a><br />
      <sub>☀️ Solaris Dev Shop (#71, #93)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/estevecastells">
        <img src="https://github.com/estevecastells.png" width="70" style="border-radius: 50%;" alt="estevecastells"/><br />
        <sub><b>estevecastells</b></sub>
      </a><br />
      <sub>⚡ Invokely (PR #74)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/Alox1d">
        <img src="https://github.com/Alox1d.png" width="70" style="border-radius: 50%;" alt="Alox1d"/><br />
        <sub><b>Alox1d</b></sub>
      </a><br />
      <sub>📦 Community Tool (#76)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/Dramex">
        <img src="https://github.com/Dramex.png" width="70" style="border-radius: 50%;" alt="Dramex"/><br />
        <sub><b>Dramex</b></sub>
      </a><br />
      <sub>🛡️ RowSafe (PR #77, #86, #87, #90)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/SergiuPogor">
        <img src="https://github.com/SergiuPogor.png" width="70" style="border-radius: 50%;" alt="SergiuPogor"/><br />
        <sub><b>SergiuPogor</b></sub>
      </a><br />
      <sub>📸 CurlShot (PR #79)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/harshitethic">
        <img src="https://github.com/harshitethic.png" width="70" style="border-radius: 50%;" alt="harshitethic"/><br />
        <sub><b>harshitethic</b></sub>
      </a><br />
      <sub>🔍 ClonePeek (#80)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/yumaheymans">
        <img src="https://github.com/yumaheymans.png" width="70" style="border-radius: 50%;" alt="yumaheymans"/><br />
        <sub><b>yumaheymans</b></sub>
      </a><br />
      <sub>🏥 CareJobs.Now (PR #83)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/mountainowl">
        <img src="https://github.com/mountainowl.png" width="70" style="border-radius: 50%;" alt="mountainowl"/><br />
        <sub><b>mountainowl</b></sub>
      </a><br />
      <sub>🦉 Bubo (PR #89)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/cpys">
        <img src="https://github.com/cpys.png" width="70" style="border-radius: 50%;" alt="cpys"/><br />
        <sub><b>cpys</b></sub>
      </a><br />
      <sub>📊 Codex Quota Overlay (#38)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/InsightFactoryAPP">
        <img src="https://github.com/InsightFactoryAPP.png" width="70" style="border-radius: 50%;" alt="InsightFactoryAPP"/><br />
        <sub><b>InsightFactoryAPP</b></sub>
      </a><br />
      <sub>🚀 YYLO (#3)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/firzen">
        <img src="https://github.com/firzen.png" width="70" style="border-radius: 50%;" alt="firzen"/><br />
        <sub><b>firzen</b></sub>
      </a><br />
      <sub>🪨 StoneSVN (PR #92)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/brodyga45">
        <img src="https://github.com/brodyga45.png" width="70" style="border-radius: 50%;" alt="brodyga45"/><br />
        <sub><b>brodyga45</b></sub>
      </a><br />
      <sub>⏰ Clockshift (PR #95)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/jn6825rsr7-afk">
        <img src="https://github.com/jn6825rsr7-afk.png" width="70" style="border-radius: 50%;" alt="jn6825rsr7-afk"/><br />
        <sub><b>jn6825rsr7-afk</b></sub>
      </a><br />
      <sub>🚢 ShipVela (PR #97)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/MGM-FALCON">
        <img src="https://github.com/MGM-FALCON.png" width="70" style="border-radius: 50%;" alt="MGM-FALCON"/><br />
        <sub><b>MGM-FALCON</b></sub>
      </a><br />
      <sub>🤖 QuelLLM (PR #99)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/vpshostreview">
        <img src="https://github.com/vpshostreview.png" width="70" style="border-radius: 50%;" alt="vpshostreview"/><br />
        <sub><b>vpshostreview</b></sub>
      </a><br />
      <sub>📊 vhr-bench (PR #101)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/antoinekm">
        <img src="https://github.com/antoinekm.png" width="70" style="border-radius: 50%;" alt="antoinekm"/><br />
        <sub><b>antoinekm</b></sub>
      </a><br />
      <sub>🎮 unicum.gg (PR #103)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/odykyi">
        <img src="https://github.com/odykyi.png" width="70" style="border-radius: 50%;" alt="odykyi"/><br />
        <sub><b>odykyi</b></sub>
      </a><br />
      <sub>⚡ Flisk (PR #104)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/f-o-x11">
        <img src="https://github.com/f-o-x11.png" width="70" style="border-radius: 50%;" alt="f-o-x11"/><br />
        <sub><b>f-o-x11</b></sub>
      </a><br />
      <sub>☁️ deed.page (PR #105)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/pooriaarab">
        <img src="https://github.com/pooriaarab.png" width="70" style="border-radius: 50%;" alt="pooriaarab"/><br />
        <sub><b>pooriaarab</b></sub>
      </a><br />
      <sub>🤖 AgentSandboxes (#107)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/Jayant134">
        <img src="https://github.com/Jayant134.png" width="70" style="border-radius: 50%;" alt="Jayant134"/><br />
        <sub><b>Jayant134</b></sub>
      </a><br />
      <sub>🐶 Dog API (PR #85)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/majorpart">
        <img src="https://github.com/majorpart.png" width="70" style="border-radius: 50%;" alt="majorpart"/><br />
        <sub><b>majorpart</b></sub>
      </a><br />
      <sub>📸 Photo AI (PR #81)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/SolonaBot">
        <img src="https://github.com/SolonaBot.png" width="70" style="border-radius: 50%;" alt="SolonaBot"/><br />
        <sub><b>SolonaBot</b></sub>
      </a><br />
      <sub>🌐 agent-browser (PR #20)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/kantorcodes">
        <img src="https://github.com/kantorcodes.png" width="70" style="border-radius: 50%;" alt="kantorcodes"/><br />
        <sub><b>kantorcodes</b></sub>
      </a><br />
      <sub>🛡️ HOL Guard (PR #127)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/seifip">
        <img src="https://github.com/seifip.png" width="70" style="border-radius: 50%;" alt="seifip"/><br />
        <sub><b>seifip</b></sub>
      </a><br />
      <sub>⚡ Kilobat CLI (#118)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/georgii-ivanov">
        <img src="https://github.com/georgii-ivanov.png" width="70" style="border-radius: 50%;" alt="georgii-ivanov"/><br />
        <sub><b>georgii-ivanov</b></sub>
      </a><br />
      <sub>☁️ Cloady MCP (#113)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/karlaCastro00">
        <img src="https://github.com/karlaCastro00.png" width="70" style="border-radius: 50%;" alt="karlaCastro00"/><br />
        <sub><b>karlaCastro00</b></sub>
      </a><br />
      <sub>🔒 VibeLocked LeakCheck (#112)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/ateymoori">
        <img src="https://github.com/ateymoori.png" width="70" style="border-radius: 50%;" alt="ateymoori"/><br />
        <sub><b>ateymoori</b></sub>
      </a><br />
      <sub>📱 Oh My Android (#117)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/bucketlistnl">
        <img src="https://github.com/bucketlistnl.png" width="70" style="border-radius: 50%;" alt="bucketlistnl"/><br />
        <sub><b>bucketlistnl</b></sub>
      </a><br />
      <sub>✈️ Bucketlist.nl (#120)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/julianosig">
        <img src="https://github.com/julianosig.png" width="70" style="border-radius: 50%;" alt="julianosig"/><br />
        <sub><b>julianosig</b></sub>
      </a><br />
      <sub>⚡ EasiRun (PR #177)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/27105198-cell">
        <img src="https://github.com/27105198-cell.png" width="70" style="border-radius: 50%;" alt="27105198-cell"/><br />
        <sub><b>27105198-cell</b></sub>
      </a><br />
      <sub>🔗 链小知区块链 (PR #181)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/Antcolombo">
        <img src="https://github.com/Antcolombo.png" width="70" style="border-radius: 50%;" alt="Antcolombo"/><br />
        <sub><b>Antcolombo</b></sub>
      </a><br />
      <sub>📈 Beliefstate API (#186)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/salemalem">
        <img src="https://github.com/salemalem.png" width="70" style="border-radius: 50%;" alt="salemalem"/><br />
        <sub><b>salemalem</b></sub>
      </a><br />
      <sub>🛡️ npmscan (PR #188)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/cloudgpuapp">
        <img src="https://github.com/cloudgpuapp.png" width="70" style="border-radius: 50%;" alt="cloudgpuapp"/><br />
        <sub><b>cloudgpuapp</b></sub>
      </a><br />
      <sub>☁️ CloudGPU MCP (#213)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/jiangxingfan1-coder">
        <img src="https://github.com/jiangxingfan1-coder.png" width="70" style="border-radius: 50%;" alt="jiangxingfan1-coder"/><br />
        <sub><b>jiangxingfan1-coder</b></sub>
      </a><br />
      <sub>🤖 Open Agent API (#221)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/Ranis2023">
        <img src="https://github.com/Ranis2023.png" width="70" style="border-radius: 50%;" alt="Ranis2023"/><br />
        <sub><b>Ranis2023</b></sub>
      </a><br />
      <sub>🖥️ OSTUM Desktop (#227)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/dragonacademy4">
        <img src="https://github.com/dragonacademy4.png" width="70" style="border-radius: 50%;" alt="dragonacademy4"/><br />
        <sub><b>dragonacademy4</b></sub>
      </a><br />
      <sub>📓 Wix to Notion (#232)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/viewer12">
        <img src="https://github.com/viewer12.png" width="70" style="border-radius: 50%;" alt="viewer12"/><br />
        <sub><b>viewer12</b></sub>
      </a><br />
      <sub>🐚 Nexus Shell (PR #235)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/masondelan">
        <img src="https://github.com/masondelan.png" width="70" style="border-radius: 50%;" alt="masondelan"/><br />
        <sub><b>masondelan</b></sub>
      </a><br />
      <sub>🧵 Selvedge (#236)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/zColdWater">
        <img src="https://github.com/zColdWater.png" width="70" style="border-radius: 50%;" alt="zColdWater"/><br />
        <sub><b>zColdWater</b></sub>
      </a><br />
      <sub>🛡️ BrandShield (#238)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/bbrainfuckk">
        <img src="https://github.com/bbrainfuckk.png" width="70" style="border-radius: 50%;" alt="bbrainfuckk"/><br />
        <sub><b>bbrainfuckk</b></sub>
      </a><br />
      <sub>⚡ Qorx CLI (PR #246)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/cport1">
        <img src="https://github.com/cport1.png" width="70" style="border-radius: 50%;" alt="cport1"/><br />
        <sub><b>cport1</b></sub>
      </a><br />
      <sub>🪤 WebDecoy Node SDK (PR #249)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/NikKurkov">
        <img src="https://github.com/NikKurkov.png" width="70" style="border-radius: 50%;" alt="NikKurkov"/><br />
        <sub><b>NikKurkov</b></sub>
      </a><br />
      <sub>👁️ SiteWatcher (PR #252)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/ankurmans">
        <img src="https://github.com/ankurmans.png" width="70" style="border-radius: 50%;" alt="ankurmans"/><br />
        <sub><b>ankurmans</b></sub>
      </a><br />
      <sub>🎬 Vertov CLI (PR #254)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/jonoringer">
        <img src="https://github.com/jonoringer.png" width="70" style="border-radius: 50%;" alt="jonoringer"/><br />
        <sub><b>jonoringer</b></sub>
      </a><br />
      <sub>🤖 Transformer.gg (PR #256)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/laotoutou">
        <img src="https://github.com/laotoutou.png" width="70" style="border-radius: 50%;" alt="laotoutou"/><br />
        <sub><b>laotoutou</b></sub>
      </a><br />
      <sub>🌐 Cloudbrowser API (PR #260)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/akii-technologies">
        <img src="https://github.com/akii-technologies.png" width="70" style="border-radius: 50%;" alt="akii-technologies"/><br />
        <sub><b>akii-technologies</b></sub>
      </a><br />
      <sub>🔍 Akii SEO Optimizer (PR #146)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/waynehamadi">
        <img src="https://github.com/waynehamadi.png" width="70" style="border-radius: 50%;" alt="waynehamadi"/><br />
        <sub><b>waynehamadi</b></sub>
      </a><br />
      <sub>📊 Datacircle (PR #150)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/Codificadito">
        <img src="https://github.com/Codificadito.png" width="70" style="border-radius: 50%;" alt="Codificadito"/><br />
        <sub><b>Codificadito</b></sub>
      </a><br />
      <sub>🤖 Treseko Community (PR #272)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/suicuLsi">
        <img src="https://github.com/suicuLsi.png" width="70" style="border-radius: 50%;" alt="suicuLsi"/><br />
        <sub><b>suicuLsi</b></sub>
      </a><br />
      <sub>🌐 MacroDial API (PR #279)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/Heming9">
        <img src="https://github.com/Heming9.png" width="70" style="border-radius: 50%;" alt="Heming9"/><br />
        <sub><b>Heming9</b></sub>
      </a><br />
      <sub>🖥️ Agenterm (PR #281)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/LiuXiyun">
        <img src="https://github.com/LiuXiyun.png" width="70" style="border-radius: 50%;" alt="LiuXiyun"/><br />
        <sub><b>LiuXiyun</b></sub>
      </a><br />
      <sub>🧠 SmarToken MCP (PR #283)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/kburrus64-max">
        <img src="https://github.com/kburrus64-max.png" width="70" style="border-radius: 50%;" alt="kburrus64-max"/><br />
        <sub><b>kburrus64-max</b></sub>
      </a><br />
      <sub>🔌 Anansi Haven MCP (PR #285)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/LikC1606">
        <img src="https://github.com/LikC1606.png" width="70" style="border-radius: 50%;" alt="LikC1606"/><br />
        <sub><b>LikC1606</b></sub>
      </a><br />
      <sub>🔬 TheoremOS (PR #288)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/abhinavm27">
        <img src="https://github.com/abhinavm27.png" width="70" style="border-radius: 50%;" alt="abhinavm27"/><br />
        <sub><b>abhinavm27</b></sub>
      </a><br />
      <sub>🔀 Migration Guard (PR #290)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/piotrpasierbek">
        <img src="https://github.com/piotrpasierbek.png" width="70" style="border-radius: 50%;" alt="piotrpasierbek"/><br />
        <sub><b>piotrpasierbek</b></sub>
      </a><br />
      <sub>⌚ Open Wearables (PR #292)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/djmoonlitse-gif">
        <img src="https://github.com/djmoonlitse-gif.png" width="70" style="border-radius: 50%;" alt="djmoonlitse-gif"/><br />
        <sub><b>djmoonlitse-gif</b></sub>
      </a><br />
      <sub>✉️ FairValid API (PR #294)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/sanjay-senthilkumar01">
        <img src="https://github.com/sanjay-senthilkumar01.png" width="70" style="border-radius: 50%;" alt="sanjay-senthilkumar01"/><br />
        <sub><b>sanjay-senthilkumar01</b></sub>
      </a><br />
      <sub>☁️ Sandscale (PR #300)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/yuseferi">
        <img src="https://github.com/yuseferi.png" width="70" style="border-radius: 50%;" alt="yuseferi"/><br />
        <sub><b>yuseferi</b></sub>
      </a><br />
      <sub>⚡ TokenDefrag (PR #303)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/mclamee">
        <img src="https://github.com/mclamee.png" width="70" style="border-radius: 50%;" alt="mclamee"/><br />
        <sub><b>mclamee</b></sub>
      </a><br />
      <sub>📱 ShipWren (PR #306)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/meleganza">
        <img src="https://github.com/meleganza.png" width="70" style="border-radius: 50%;" alt="meleganza"/><br />
        <sub><b>meleganza</b></sub>
      </a><br />
      <sub>🌐 Melega Space API (PR #308)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/iyuyoung">
        <img src="https://github.com/iyuyoung.png" width="70" style="border-radius: 50%;" alt="iyuyoung"/><br />
        <sub><b>iyuyoung</b></sub>
      </a><br />
      <sub>📏 HeightPair MCP (PR #313)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/harbourlark">
        <img src="https://github.com/harbourlark.png" width="70" style="border-radius: 50%;" alt="harbourlark"/><br />
        <sub><b>harbourlark</b></sub>
      </a><br />
      <sub>🌊 Siebly Hyperliquid SDK (PR #315)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/SebastiaanBoon">
        <img src="https://github.com/SebastiaanBoon.png" width="70" style="border-radius: 50%;" alt="SebastiaanBoon"/><br />
        <sub><b>SebastiaanBoon</b></sub>
      </a><br />
      <sub>🧠 Cloud Alter Ego (PR #334)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/JinPen-G">
        <img src="https://github.com/JinPen-G.png" width="70" style="border-radius: 50%;" alt="JinPen-G"/><br />
        <sub><b>JinPen-G</b></sub>
      </a><br />
      <sub>🧱 Zelo (PR #336)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/aistudio12">
        <img src="https://github.com/aistudio12.png" width="70" style="border-radius: 50%;" alt="aistudio12"/><br />
        <sub><b>aistudio12</b></sub>
      </a><br />
      <sub>🔌 SocialMediaScraper MCP (PR #341)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/AndrewRober">
        <img src="https://github.com/AndrewRober.png" width="70" style="border-radius: 50%;" alt="AndrewRober"/><br />
        <sub><b>AndrewRober</b></sub>
      </a><br />
      <sub>📊 FameMetric oEmbed (PR #348)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/yuvin-labs">
        <img src="https://github.com/yuvin-labs.png" width="70" style="border-radius: 50%;" alt="yuvin-labs"/><br />
        <sub><b>yuvin-labs</b></sub>
      </a><br />
      <sub>🛡️ Yuvin Consequence Layer (PR #350)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/wxy133">
        <img src="https://github.com/wxy133.png" width="70" style="border-radius: 50%;" alt="wxy133"/><br />
        <sub><b>wxy133</b></sub>
      </a><br />
      <sub>🔀 megaworking (PR #352)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/hdiesel323">
        <img src="https://github.com/hdiesel323.png" width="70" style="border-radius: 50%;" alt="hdiesel323"/><br />
        <sub><b>hdiesel323</b></sub>
      </a><br />
      <sub>🤖 Agent Desk (PR #360)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/KGKallasmaa">
        <img src="https://github.com/KGKallasmaa.png" width="70" style="border-radius: 50%;" alt="KGKallasmaa"/><br />
        <sub><b>KGKallasmaa</b></sub>
      </a><br />
      <sub>🔍 Keenable (PR #361)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/shisan12323">
        <img src="https://github.com/shisan12323.png" width="70" style="border-radius: 50%;" alt="shisan12323"/><br />
        <sub><b>shisan12323</b></sub>
      </a><br />
      <sub>🤖 Giky API Catalog (#366)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/dbbykerk">
        <img src="https://github.com/dbbykerk.png" width="70" style="border-radius: 50%;" alt="dbbykerk"/><br />
        <sub><b>dbbykerk</b></sub>
      </a><br />
      <sub>💬 Left Unsaid (PR #367)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/Nik5036350">
        <img src="https://github.com/Nik5036350.png" width="70" style="border-radius: 50%;" alt="Nik5036350"/><br />
        <sub><b>Nik5036350</b></sub>
      </a><br />
      <sub>🌐 GimmeProxy (#379)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/furkanerday">
        <img src="https://github.com/furkanerday.png" width="70" style="border-radius: 50%;" alt="furkanerday"/><br />
        <sub><b>furkanerday</b></sub>
      </a><br />
      <sub>🪵 LogBrew (PR #385)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/NginxL">
        <img src="https://github.com/NginxL.png" width="70" style="border-radius: 50%;" alt="NginxL"/><br />
        <sub><b>NginxL</b></sub>
      </a><br />
      <sub>🌐 curl CLI (PR #386)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/cooldk">
        <img src="https://github.com/cooldk.png" width="70" style="border-radius: 50%;" alt="cooldk"/><br />
        <sub><b>cooldk</b></sub>
      </a><br />
      <sub>🔐 MCP Env Presence (PR #389)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/roxprojects043-crypto">
        <img src="https://github.com/roxprojects043-crypto.png" width="70" style="border-radius: 50%;" alt="roxprojects043-crypto"/><br />
        <sub><b>roxprojects043-crypto</b></sub>
      </a><br />
      <sub>🧰 500Toolbox (PR #390)</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/jianpingliu">
        <img src="https://github.com/jianpingliu.png" width="70" style="border-radius: 50%;" alt="jianpingliu"/><br />
        <sub><b>jianpingliu</b></sub>
      </a><br />
      <sub>🗺️ G Maps Crawl Search API (PR #394)</sub>
    </td>
  </tr>
</table>

<div align="center">

[![DevShelf Contributors](https://contrib.rocks/image?repo=RitualDev-Lab/DevShelf)](https://github.com/RitualDev-Lab/DevShelf/graphs/contributors)

*Want your avatar here? Submit a pull request with your favorite developer tool or fix an open issue!*

</div>

---

## 🚀 Community Contributions & Issue Hub

DevShelf is powered by the open-source community! We provide tailored issue templates for every kind of contribution:

| Action / Goal | Issue Template | Description |
| :--- | :--- | :--- |
| **🎃 Hacktoberfest 2026** | [**View Guide →**](HACKTOBERFEST.md) • [**Starter Task →**](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=08_hacktoberfest_task.yml) | Find qualifying starter tasks, curation guidelines, and earn Hacktoberfest recognition |
| **🤖 Submit an MCP Server (Two-for-One)** | [**Submit on MCPShelf →**](https://github.com/RitualDev-Lab/MCPShelf/issues/new?template=mcp_server_submission.yml) • [**Web Wizard →**](https://mcp.ritualdev.in/submit.html) | Submit on **MCPShelf** first for 1-click Cursor/Claude/VS Code install links, 5-factor Trust Score, Verified Badge, & automatic sync to **DevShelf** via \`cross-sync-devshelf.yml\` |
| **🚀 Submit Open Source Tool** | [**Open Project Form →**](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=01_submit_tool.yml) | Submit your developer tool, CLI, or library for automated addition & social shoutout |
| **🌐 Submit Free Public API** | [**Open API Form →**](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=02_submit_api.yml) | Add a free, no-key, or generous rate-limit public API |
| **💡 Propose a Feature** | [**Open Feature Request →**](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=03_feature_request.yml) | Suggest new UI features, dark mode, filtering capabilities, or web app improvements |
| **🌱 Good First Issue** | [**Open Starter Task →**](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=04_good_first_issue.yml) | Propose or claim bite-sized tasks for new open-source contributors |
| **📖 Docs & Guides** | [**Open Docs Issue →**](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=05_docs_improvement.yml) | Suggest clarifications or guides for DevShelf or the Wiki |
| **🔗 Report Broken Link** | [**Open Health Report →**](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=06_report_broken_link.yml) | Flag an unreachable URL or moved API endpoint |
| **🚨 Report Paywall / Spam** | [**Open Content Report →**](https://github.com/RitualDev-Lab/DevShelf/issues/new?template=07_content_report.yml) | Report deceptive paywalls or spam for immediate delisting |

---

## ⚡ GitHub Action (${B}RitualDev-Lab/DevShelf${B})

Keep your open-source developer tool or free public API automatically synchronized with **DevShelf** on every release or push using our reusable GitHub Action.

1. Add a ${B}.devshelf.yml${B} manifest at the root of your repository:

${BT}yaml
name: FastLint CLI
type: cli
category: CLI & Developer Utilities
description: Blazing fast open-source linter with zero paywalls.
url: https://fastlint.example.dev
repo: https://github.com/example/fastlint
license: MIT
freeTier: 100% Free & Open Source
statusTags: [Open Source, Offline]
${BT}

2. Add the workflow to ${B}.github/workflows/devshelf-sync.yml${B}:

${BT}yaml
name: Sync to DevShelf
on:
  release:
    types: [published]
  push:
    branches: [main]
    paths: ['.devshelf.yml']

jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: RitualDev-Lab/DevShelf@v1
        with:
          manifest_path: '.devshelf.yml'
          # Optional: PAT with repo scope to open a direct PR (falls back to Edge API / Issue link)
          # github_token: \${{ secrets.DEVSHELF_TOKEN }}
${BT}

| Input / Output | Kind | Default | Description |
| :--- | :---: | :--- | :--- |
| ${B}manifest_path${B} | Input | ${B}.devshelf.yml${B} | Path to the manifest file in your repository |
| ${B}github_token${B} | Input | ${B}""${B} | Optional PAT to open a direct PR on ${B}RitualDev-Lab/DevShelf${B} |
| ${B}submission_endpoint${B} | Input | ${B}https://mcp.ritualdev.in/api/v1/devshelf/submit${B} | Submission API fallback endpoint |
| ${B}dry_run${B} | Input | ${B}false${B} | Validate and normalize manifest without network calls |
| ${B}tool_name${B}, ${B}valid${B}, ${B}sync_mode${B}, ${B}pr_url${B}, ${B}issue_url${B} | Output | — | Normalized metadata, sync mode, PR URL, and prefilled submission URL |

---

## 🛠️ How to Contribute via Pull Request (PR)
1. Fork this repository and clone your fork.
2. Add your entry to the appropriate JSON file in the ${B}shelf/${B} directory (${B}shelf/apis.json${B}, ${B}shelf/cli-tools.json${B}, ${B}shelf/ai-tools.json${B}, etc.).
3. Run ${B}pnpm run validate${B} to test schema conformance.
4. Run ${B}pnpm run build${B} to re-generate the web directory, category markdown documents, and README.
5. Submit your PR — our automated GitHub Actions will review and merge it!

---

## 🛡️ Quality Guidelines
- **No Paywalled "Free Trials"**: APIs and tools must have a permanent free tier or be 100% open-source.
- **Active Projects**: Repositories must have a README, an open-source license, and be publicly accessible.
- **Native Binary Security (SEC-06)**: Pre-compiled executables (${B}.exe${B}, ${B}.dmg${B}, ${B}.msi${B}) must satisfy our [Binary Trust Policy](docs/BINARY_TRUST_POLICY.md) (Authenticode / Apple Notarization) to receive Verified/Featured badges.
- **Zero Spam**: Crypto schemes, affiliate spam, and deceptive links will be permanently rejected.

---

## 🏗️ Built With

<div align="center">

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Biome](https://img.shields.io/badge/Biome-60A5FA?style=flat-square&logo=biome&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-222?style=flat-square&logo=github&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-F69220?style=flat-square&logo=pnpm&logoColor=white)

</div>

---

## 👥 Community Contributors

DevShelf is proudly open-source and built together with the global developer community. Massive thanks to everyone who has submitted tools, reported broken links, or contributed to the directory!

<div align="center">

<a href="https://github.com/RitualDev-Lab/DevShelf/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=RitualDev-Lab/DevShelf" alt="DevShelf Contributors" width="800" />
</a>

</div>

---

## 💖 Support DevShelf

DevShelf is a 100% free and open-source community directory. If DevShelf saved you cloud expenses or helped discover useful tools, consider supporting server uptime and automated healthcheck infrastructure:

<div align="center">

[![GitHub Sponsors](https://img.shields.io/badge/GitHub_Sponsors-RitualDev--Lab-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/RitualDev-Lab)
[![Sponsor on Dodo Payments](https://img.shields.io/badge/Sponsor-Dodo%20Payments-8b5cf6?style=for-the-badge&logo=shield&logoColor=white)](https://checkout.dodopayments.com/buy/pdt_0NpjONGugY5QkrFDUaPva)
[![Interactive Donation Portal](https://img.shields.io/badge/Donation_Portal-Cards%20%7C%20UPI%20%7C%20Apple%20Pay-ff5964?style=for-the-badge&logo=heart&logoColor=white)](https://ritualdev.in/donate)

[**❤️ GitHub Sponsors**](https://github.com/sponsors/RitualDev-Lab) &nbsp;•&nbsp; [**💖 Sponsor via Dodo Payments**](https://checkout.dodopayments.com/buy/pdt_0NpjONGugY5QkrFDUaPva) &nbsp;•&nbsp; [**🎁 Donation Portal (USD & INR UPI)**](https://ritualdev.in/donate)

</div>

---

## 📜 License
Distributed under the **MIT License**. See [LICENSE](LICENSE) for more information.

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,12,19,24,30&height=100&section=footer">
  <img alt="" src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,12,19,24,30&height=100&section=footer" width="100%">
</picture>

<sub>Curated with ❤️ by <a href="https://github.com/RitualDev-Lab">RitualDev-Lab</a> and the global open-source community.</sub>

<sub>⭐ If DevShelf saved you time, consider giving this repo a star — it helps other developers discover these resources!</sub>

</div>
`;

  await fs.writeFile(path.join(root, "README.md"), md, "utf8");
  console.log(
    `✅ Successfully built README.md and 8 category docs in docs/ with ${totalItems} curated resources.`,
  );
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
