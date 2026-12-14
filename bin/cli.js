#!/usr/bin/env node

/**
 * DevShelf CLI & Interactive TUI
 * Discover 500+ curated developer tools, free APIs, AI agents, and perks from your terminal.
 *
 * Usage:
 *   npx devshelf                     # Interactive TUI mode
 *   npx devshelf search <query>      # Instant search
 *   npx devshelf list [category]     # List tools in category
 *   npx devshelf random              # Pick a random resource
 *   npx devshelf stats               # Catalog telemetry & counts
 *   npx devshelf open <name>         # Open resource URL in default browser
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import {
  getCacheFilePath,
  getResourceUrl,
  loadCatalog,
  refreshCatalog,
  searchCatalog,
} from "./lib/catalog.js";
import { loadNewsletter } from "./lib/newsletter.js";
import { loadSponsors } from "./lib/sponsors.js";
import {
  SUBMIT_VALUE_FLAGS,
  buildSubmissionEntry,
  getCliOption,
  parseSubmitOptions,
} from "./lib/submit.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Color support
const useColor = process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== "dumb";

const c = {
  reset: useColor ? "\x1b[0m" : "",
  bold: useColor ? "\x1b[1m" : "",
  dim: useColor ? "\x1b[2m" : "",
  italic: useColor ? "\x1b[3m" : "",
  underline: useColor ? "\x1b[4m" : "",
  purple: useColor ? "\x1b[38;2;168;85;247m" : "",
  cyan: useColor ? "\x1b[38;2;6;182;212m" : "",
  blue: useColor ? "\x1b[38;2;59;130;246m" : "",
  green: useColor ? "\x1b[38;2;34;197;94m" : "",
  amber: useColor ? "\x1b[38;2;245;158;11m" : "",
  red: useColor ? "\x1b[38;2;239;68;68m" : "",
  gray: useColor ? "\x1b[38;2;148;163;184m" : "",
  white: useColor ? "\x1b[97m" : "",
};

// Open URL cross-platform — safely open web URLs without invoking shell interpreters
function openUrl(url) {
  if (!url || typeof url !== "string") return;

  // Strictly validate URL to only allow web protocols (prevents script/executable execution)
  let parsed;
  try {
    parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return;
    }
  } catch {
    return;
  }

  const safeUrl = parsed.href;

  if (process.platform === "win32") {
    // Avoid cmd.exe command-line parsing and comspec environment tampering entirely
    const child = spawn("rundll32.exe", ["url.dll,FileProtocolHandler", safeUrl], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    return;
  }

  const opener = process.platform === "darwin" ? "open" : "xdg-open";
  const child = spawn(opener, [safeUrl], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();
}

// Load resources from local file or fetch remotely using shared loader
async function loadData(options = {}) {
  const cliArgs = process.argv.slice(2);
  const shouldRefresh = cliArgs.includes("--refresh") || cliArgs.includes("-r");
  return loadCatalog({ ...options, refresh: options.refresh || shouldRefresh });
}

async function loadMatchmakerData() {
  const localMatchmakerPath = path.join(__dirname, "..", "site", "matchmaker.json");
  if (fs.existsSync(localMatchmakerPath)) {
    try {
      const raw = fs.readFileSync(localMatchmakerPath, "utf8");
      return JSON.parse(raw);
    } catch {
      // Fall through
    }
  }

  try {
    const res = await fetch("https://devshelf.ritualdev.in/matchmaker.json", {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Remote failed
  }
  return null;
}

function printMatchmakerProject(proj, index = null) {
  const idxStr = index !== null ? `${c.purple}[${index + 1}]${c.reset} ` : "";
  const starsStr = typeof proj.stars === "number" ? ` ⭐ ${proj.stars.toLocaleString()}` : "";
  const activeStr = proj.lastActivityRelative ? ` 🕒 Active ${proj.lastActivityRelative}` : "";
  const langBadge = proj.language ? ` ${c.cyan}[${proj.language}]${c.reset}` : "";

  console.log(
    `  ${idxStr}${c.bold}${proj.name}${c.reset}${langBadge}${c.amber}${starsStr}${c.reset}${c.green}${activeStr}${c.reset}`,
  );
  if (proj.description) {
    console.log(`    ${c.gray}${proj.description}${c.reset}`);
  }
  if (proj.seeking) {
    console.log(`    ${c.amber}🎯 Seeking:${c.reset} ${proj.seeking}`);
  }
  if (Array.isArray(proj.issues) && proj.issues.length > 0) {
    console.log(`    ${c.green}Good First Issues:${c.reset}`);
    proj.issues.slice(0, 3).forEach((iss) => {
      const commentsStr = iss.comments ? ` (💬 ${iss.comments})` : "";
      console.log(`      • ${iss.title}${c.gray}${commentsStr}${c.reset}`);
      console.log(`        ${c.underline}${c.blue}${iss.url}${c.reset}`);
    });
  }
  console.log();
}

function getCliVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
    return pkg.version || "1.1.2";
  } catch {
    return "1.1.2";
  }
}

function printHeader() {
  const version = getCliVersion();
  console.log(`
${c.purple}${c.bold}  📚 DevShelf CLI & TUI${c.reset} ${c.gray}v${version}${c.reset}
${c.cyan}  The Crowdsourced Zero-Paywall Developer Directory${c.reset}
${c.gray}  ─────────────────────────────────────────────────────────────${c.reset}`);
}

function printHelp() {
  printHeader();
  console.log(`
${c.bold}USAGE:${c.reset}
  ${c.green}npx devshelf${c.reset}                                 Launch interactive Terminal User Interface (TUI)
  ${c.green}npx devshelf daily [--quiet]${c.reset}                 Print today's curated open-source discovery
  ${c.green}npx devshelf search <query> [options]${c.reset}        Fuzzy search tools, APIs, and AI agents
  ${c.green}npx devshelf compare <t1> <t2> [t3]${c.reset}          Compare up to 3 tools & generate shareable #collection URL
  ${c.green}npx devshelf demo${c.reset}                            Zero-config showcase comparing top curated stack
  ${c.green}npx devshelf explain <name>${c.reset}                  Deep-dive tool explainer, install command & Docker
  ${c.green}npx devshelf install <tool-slug>${c.reset}               1-Click install MCP server into Claude, Cursor & Windsurf
  ${c.green}npx devshelf uninstall <tool-slug>${c.reset}             Remove MCP server from client configurations
  ${c.green}npx devshelf mcp:list${c.reset}                         List installed MCP servers across AI coding clients
  ${c.green}npx devshelf contribute [query]${c.reset}              Find repos actively seeking help & starter tasks
  ${c.green}npx devshelf list [category]${c.reset}                 List items by category
  ${c.green}npx devshelf random${c.reset}                          Discover a random curated resource
  ${c.green}npx devshelf stats${c.reset}                           Show catalog counts and metrics
  ${c.green}npx devshelf update${c.reset}                          Refresh catalog cache from live directory
  ${c.green}npx devshelf sponsors${c.reset}                        Display Wall of Patrons & verified backer ledger
  ${c.green}npx devshelf newsletter${c.reset}                      Read latest DevShelf Weekly issue & zero-paywall tools
  ${c.green}npx devshelf submit [options]${c.reset}                 Submit a new free developer tool via PR from terminal
  ${c.green}npx devshelf companion [query]${c.reset}               Launch menu-bar offline quick launcher
  ${c.green}npx devshelf playground${c.reset}                       Launch interactive Web API & MCP Playground
  ${c.green}npx devshelf mcp${c.reset}                             Launch DevShelf as a Model Context Protocol (MCP) server
  ${c.green}npx devshelf open <name>${c.reset}                      Open resource URL directly in browser

${c.bold}OPTIONS:${c.reset}
  ${c.cyan}-t, --tag <tag>${c.reset}                            Filter by semantic tag (e.g. "No Card Required", "mcp")
  ${c.cyan}--free-tier-storage, --storage <size>${c.reset}     Filter by free-tier storage threshold (e.g. "500mb", "1gb")
  ${c.cyan}-c, --category <cat>${c.reset}                       Filter by category (e.g. "ai", "apis", "database")
  ${c.cyan}--target <clients>${c.reset}                          Target specific clients: claude, cursor, windsurf
  ${c.cyan}--workspace, -w${c.reset}                            Write Cursor config to local .cursor/mcp.json
  ${c.cyan}--dry-run${c.reset}                                  Preview configuration changes without writing
  ${c.cyan}-q, --quiet${c.reset}                                  Ultra-compact output for .zshrc / .bashrc execution
  ${c.cyan}--markdown, --md${c.reset}                             Output copy-pasteable Markdown matrix & share URL
  ${c.cyan}--share${c.reset}                                      Print shareable DevShelf #collection= URL
  ${c.cyan}--json${c.reset}                                       Output raw JSON results for piping
  ${c.cyan}--open${c.reset}                                       Open first result in browser
  ${c.cyan}-h, --help${c.reset}                                   Show this help message
  ${c.cyan}-v, --version${c.reset}                                Show version

${c.bold}EXAMPLES:${c.reset}
  ${c.gray}$${c.reset} npx devshelf search "postgres" --free-tier-storage 500mb
  ${c.gray}$${c.reset} npx devshelf install filesystem
  ${c.gray}$${c.reset} npx devshelf install sqlite --target claude,cursor
  ${c.gray}$${c.reset} npx devshelf mcp:list
  ${c.gray}$${c.reset} npx devshelf search "agent" --tag "mcp"
  ${c.gray}$${c.reset} npx devshelf search "postman"
  ${c.gray}$${c.reset} npx devshelf daily --quiet
  ${c.gray}$${c.reset} npx devshelf contribute "rust"
  ${c.gray}$${c.reset} npx devshelf list "ai"
  ${c.gray}$${c.reset} npx devshelf random
`);
}

function getDailyItem(resources) {
  if (!resources || resources.length === 0) return null;
  const today = new Date();
  const year = today.getUTCFullYear();
  const month = String(today.getUTCMonth() + 1).padStart(2, "0");
  const day = String(today.getUTCDate()).padStart(2, "0");
  const dateStr = `${year}-${month}-${day}`;
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) % 2147483647;
  }
  const index = Math.abs(hash) % resources.length;
  return { date: dateStr, item: resources[index] };
}

function searchItems(resources, query, options = {}) {
  return searchCatalog(resources, query, options);
}

function printItemCard(item, index) {
  if (!item || typeof item !== "object") {
    console.log(`\n  ${c.red}No catalog resource found.${c.reset}`);
    return;
  }
  const prefix = index !== undefined ? `${c.purple}[${index + 1}]${c.reset} ` : "";
  const name = `${c.bold}${c.white}${item.name || "Unknown Tool"}${c.reset}`;
  const affiliated = item.firstParty ? ` ${c.cyan}[RitualDev Affiliated]${c.reset}` : "";
  const cat = `${c.dim}(${item.category || item.section || "Tool"})${c.reset}`;
  const url = getResourceUrl(item);

  console.log(`\n  ${prefix}${name}${affiliated} ${cat}`);
  if (item.alternativeTo) {
    console.log(
      `  ${c.purple}⚡ Alternative to:${c.reset} ${c.bold}${item.alternativeTo}${c.reset}`,
    );
  }
  if (item.description) {
    console.log(`  ${c.gray}${item.description}${c.reset}`);
  }

  const badges = [];
  if (item.language) badges.push(`${c.cyan}Lang: ${item.language}${c.reset}`);
  if (item.license) badges.push(`${c.blue}Lic: ${item.license}${c.reset}`);
  if (item.dockerCompose) badges.push(`${c.cyan}🐳 Self-Hostable${c.reset}`);
  if (item.auth) badges.push(`${c.green}Auth: ${item.auth}${c.reset}`);
  if (item.rateLimit) badges.push(`${c.amber}Rate: ${item.rateLimit}${c.reset}`);
  if (item.freeTier) badges.push(`${c.green}Free: ${item.freeTier}${c.reset}`);
  if (item.perkValue) badges.push(`${c.amber}Perk: ${item.perkValue}${c.reset}`);

  if (badges.length > 0) {
    console.log(`  ${badges.join("  ")}`);
  }

  if (url) {
    console.log(`  ${c.underline}${c.blue}${url}${c.reset}`);
  }
}

function printDeepExplainer(item) {
  if (!item || typeof item !== "object") {
    console.log(`\n  ${c.red}No catalog resource found.${c.reset}`);
    return;
  }
  const slug = String(item.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const featured = item.featured ? ` ${c.amber}⭐ [Featured Partner]${c.reset}` : "";
  const cat = `${c.dim}(${item.category || item.section || "Developer Tool"})${c.reset}`;
  const url = getResourceUrl(item);

  console.log(`\n  ${c.bold}${c.white}${item.name}${c.reset}${featured} ${cat}`);
  console.log(`  ${c.gray}─────────────────────────────────────────────────────────────${c.reset}`);

  if (item.alternativeTo) {
    console.log(
      `  ${c.purple}⚡ Open-Source Alternative to:${c.reset} ${c.bold}${item.alternativeTo}${c.reset}`,
    );
  }

  if (item.description) {
    console.log(`\n  ${c.cyan}💡 What It Does:${c.reset}`);
    console.log(`  ${item.description}`);
  }

  if (Array.isArray(item.statusTags) && item.statusTags.length > 0) {
    console.log(`\n  ${c.green}🛡️ Capabilities & Badges:${c.reset}`);
    console.log(`  ${item.statusTags.map((t) => `${c.green}✓${c.reset} ${t}`).join("  ")}`);
  }

  const lang = (item.language || "").toLowerCase();
  let installCmd = `npx ${slug}`;
  if (lang.includes("go")) {
    const repo = (item.repo || slug).replace("https://github.com/", "");
    installCmd = `go install github.com/${repo}@latest`;
  } else if (lang.includes("python")) {
    installCmd = `pip install ${slug}`;
  } else if (lang.includes("rust")) {
    installCmd = `cargo install ${slug}`;
  } else if (item.repo) {
    const r = item.repo.startsWith("http") ? item.repo : `https://github.com/${item.repo}`;
    installCmd = `git clone ${r}.git`;
  }

  console.log(`\n  ${c.amber}🚀 Quick Install & Run:${c.reset}`);
  console.log(`    ${c.bold}$ ${installCmd}${c.reset}`);

  if (item.dockerCompose) {
    console.log(`\n  ${c.blue}🐳 Docker Compose (Self-Hostable):${c.reset}`);
    const indented = item.dockerCompose
      .split("\n")
      .map((l) => `    ${l}`)
      .join("\n");
    console.log(`${c.gray}${indented}${c.reset}`);
    console.log(`    ${c.dim}Run: docker compose up -d${c.reset}`);
  }

  console.log(`\n  ${c.cyan}📊 Specifications:${c.reset}`);
  console.log(`    • License: ${item.license || "Open Source"}`);
  console.log(`    • Free Tier: ${item.freeTier || "100% Free / OSS"}`);
  console.log(`    • Authentication: ${item.auth || "None Required"}`);
  if (item.rateLimit) console.log(`    • Rate Limits: ${item.rateLimit}`);

  console.log(`\n  ${c.purple}🔗 Links & Web Directory:${c.reset}`);
  if (url) console.log(`    • Official / Repository: ${c.underline}${c.blue}${url}${c.reset}`);
  console.log(
    `    • Web Permalink: ${c.underline}${c.cyan}https://devshelf.ritualdev.in/#${slug}${c.reset}`,
  );
  console.log();
}

// Interactive TUI
async function runInteractiveTui(data) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (query) => new Promise((resolve) => rl.question(query, resolve));

  const resources = data.resources || [];

  const milestone =
    data.milestone || (data.totalCount ? `${Math.floor(data.totalCount / 10) * 10}+` : "530+");

  while (true) {
    console.clear();
    printHeader();
    console.log(`
  ${c.bold}Main Menu:${c.reset}
    ${c.purple}[1]${c.reset} 🔍 Search ${milestone} Tools, APIs & AI Agents
    ${c.purple}[2]${c.reset} 📂 Browse Categories
    ${c.purple}[3]${c.reset} 💡 Explain a Tool (Deep Breakdown & Docker Recipes)
    ${c.purple}[4]${c.reset} 🎲 Pick a Random Resource
    ${c.purple}[5]${c.reset} 🤝 Contributor Matchmaker (Live Good First Issues)
    ${c.purple}[6]${c.reset} 📊 Catalog Statistics
    ${c.purple}[7]${c.reset} 🌐 Open Live Web Directory
    ${c.purple}[0]${c.reset} 🚪 Exit
`);

    const choice = (await question(`  ${c.green}Select an option [0-7]:${c.reset} `)).trim();

    if (choice === "0" || choice.toLowerCase() === "exit" || choice.toLowerCase() === "q") {
      console.log(`\n  ${c.purple}Happy hacking with DevShelf! ⭐${c.reset}\n`);
      rl.close();
      process.exit(0);
    }

    if (choice === "1") {
      // Search mode
      const query = await question(
        `\n  ${c.cyan}Enter search term (e.g. postgres, auth, ai, llm, qa):${c.reset} `,
      );
      if (!query.trim()) continue;

      const matches = searchItems(resources, query);
      console.log(`\n  ${c.bold}Found ${matches.length} matching resources:${c.reset}`);

      const displayList = matches.slice(0, 15);
      displayList.forEach((item, idx) => printItemCard(item, idx));

      if (matches.length > 15) {
        console.log(
          `\n  ${c.dim}... and ${matches.length - 15} more results. Refine your search for more specific matches.${c.reset}`,
        );
      }

      if (displayList.length > 0) {
        const itemChoice = (
          await question(
            `\n  ${c.green}Enter number to view deep explanation & install command (or press Enter to return):${c.reset} `,
          )
        ).trim();
        const selectedIndex = Number.parseInt(itemChoice, 10) - 1;
        if (!Number.isNaN(selectedIndex) && displayList[selectedIndex]) {
          const selectedItem = displayList[selectedIndex];
          printDeepExplainer(selectedItem);
          const subAction = (
            await question(`  ${c.cyan}[O] Open in Browser  [Enter] Continue:${c.reset} `)
          )
            .trim()
            .toLowerCase();
          if (subAction === "o" || subAction === "open") {
            const targetUrl = getResourceUrl(selectedItem);
            console.log(`  🚀 Opening ${targetUrl}...`);
            openUrl(targetUrl);
          }
          await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
        }
      } else {
        await question(`\n  ${c.gray}Press Enter to continue...${c.reset}`);
      }
    } else if (choice === "2") {
      // Browse categories
      const categories = [
        { label: "🌐 Free Public APIs", filter: "apis" },
        { label: "🤖 AI Agents & Local LLMs", filter: "ai" },
        { label: "⚡ CLI Tools & Productivity", filter: "cli" },
        { label: "🧪 Testing & QA Automations", filter: "testing" },
        { label: "☁️ Free Cloud & Databases", filter: "cloud" },
        { label: "🤝 Up for Grabs / Contributors Wanted", filter: "contributors" },
        { label: "🎁 Developer Perks & Startup Credits", filter: "perk" },
        { label: "🚀 1-Click Deploy Boilerplates", filter: "boilerplate" },
      ];

      console.log(`\n  ${c.bold}Categories:${c.reset}`);
      categories.forEach((cat, idx) => {
        console.log(`    ${c.purple}[${idx + 1}]${c.reset} ${cat.label}`);
      });

      const catChoice = (
        await question(`\n  ${c.green}Select a category [1-8]:${c.reset} `)
      ).trim();
      const catIndex = Number.parseInt(catChoice, 10) - 1;

      if (!Number.isNaN(catIndex) && categories[catIndex]) {
        const cat = categories[catIndex];
        const filtered = resources.filter((item) => {
          const type = (item.type || "").toLowerCase();
          const sec = (item.section || "").toLowerCase();
          return type.includes(cat.filter) || sec.includes(cat.filter);
        });

        console.log(`\n  ${c.bold}${cat.label} (${filtered.length} resources):${c.reset}`);
        const displayList = filtered.slice(0, 10);
        displayList.forEach((item, idx) => printItemCard(item, idx));

        const itemChoice = (
          await question(
            `\n  ${c.green}Enter number to open URL (or press Enter to return):${c.reset} `,
          )
        ).trim();
        const selectedIndex = Number.parseInt(itemChoice, 10) - 1;
        if (!Number.isNaN(selectedIndex) && displayList[selectedIndex]) {
          const targetUrl = getResourceUrl(displayList[selectedIndex]);
          console.log(`  🚀 Opening ${targetUrl}...`);
          openUrl(targetUrl);
          await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
        }
      }
    } else if (choice === "3") {
      // Explain a tool
      const toolQuery = (
        await question(
          `\n  ${c.cyan}Enter tool name to explain (e.g. ollama, agentshield, neon, bruno):${c.reset} `,
        )
      )
        .trim()
        .toLowerCase();
      if (!toolQuery) continue;

      const item =
        resources.find((r) => r.name.toLowerCase() === toolQuery) ||
        resources.find((r) => r.name.toLowerCase().includes(toolQuery));

      if (!item) {
        console.log(`\n  ${c.red}No tool matching "${toolQuery}" was found.${c.reset}`);
        await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
        continue;
      }

      printDeepExplainer(item);
      const subAction = (
        await question(`  ${c.cyan}[O] Open in Browser  [Enter] Continue:${c.reset} `)
      )
        .trim()
        .toLowerCase();
      if (subAction === "o" || subAction === "open") {
        const targetUrl = getResourceUrl(item);
        console.log(`  🚀 Opening ${targetUrl}...`);
        openUrl(targetUrl);
      }
      await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
    } else if (choice === "4") {
      // Random resource
      if (!resources || resources.length === 0) {
        console.log(`\n  ${c.red}No catalog items available.${c.reset}`);
        await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
        continue;
      }
      const randomItem = resources[Math.floor(Math.random() * resources.length)];
      console.log(`\n  ${c.bold}🎲 Random Pick:${c.reset}`);
      printItemCard(randomItem);

      const openIt = (await question(`\n  ${c.green}Open in browser? [y/N]:${c.reset} `))
        .trim()
        .toLowerCase();
      if (openIt === "y" || openIt === "yes") {
        openUrl(getResourceUrl(randomItem));
      }
      await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
    } else if (choice === "5") {
      // Contributor Matchmaker
      const mmData = await loadMatchmakerData();
      if (!mmData || !Array.isArray(mmData.projects)) {
        console.log(`\n  ${c.red}Could not load Matchmaker telemetry data.${c.reset}`);
      } else {
        const langChoice = (
          await question(
            `\n  ${c.cyan}Filter by language or query (e.g. rust, typescript, python, or press Enter for all):${c.reset} `,
          )
        )
          .trim()
          .toLowerCase();

        let filtered = mmData.projects;
        if (langChoice) {
          filtered = filtered.filter((p) => {
            const name = (p.name || "").toLowerCase();
            const lang = (p.language || "").toLowerCase();
            const seeking = (p.seeking || "").toLowerCase();
            const tech = Array.isArray(p.techStack) ? p.techStack.join(" ").toLowerCase() : "";
            return (
              name.includes(langChoice) ||
              lang.includes(langChoice) ||
              seeking.includes(langChoice) ||
              tech.includes(langChoice)
            );
          });
        }

        console.log(
          `\n  ${c.bold}🤝 Contributor Matchmaker (${filtered.length} projects found):${c.reset}\n`,
        );
        const displayList = filtered.slice(0, 8);
        displayList.forEach((p, idx) => printMatchmakerProject(p, idx));

        if (displayList.length > 0) {
          const itemChoice = (
            await question(
              `\n  ${c.green}Enter number to open repo in browser (or press Enter to return):${c.reset} `,
            )
          ).trim();
          const selectedIndex = Number.parseInt(itemChoice, 10) - 1;
          if (!Number.isNaN(selectedIndex) && displayList[selectedIndex]) {
            const targetUrl = displayList[selectedIndex].repo;
            console.log(`  🚀 Opening ${targetUrl}...`);
            openUrl(targetUrl);
            await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
          }
        } else {
          await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
        }
      }
    } else if (choice === "6") {
      // Stats
      console.log(`\n  ${c.bold}📊 DevShelf Catalog Telemetry:${c.reset}`);
      console.log(
        `  Total Resources:      ${c.purple}${c.bold}${data.totalCount || resources.length}${c.reset}`,
      );
      if (data.counts) {
        console.log(`  GitHub Repositories:  ${c.cyan}${data.counts.repos || "300+"}${c.reset}`);
        console.log(`  Public Free APIs:     ${c.green}${data.counts.apis || "90+"}${c.reset}`);
        console.log(`  AI & Local LLMs:      ${c.purple}${data.counts.aiTools || "80+"}${c.reset}`);
        console.log(`  CLI Utilities:        ${c.cyan}${data.counts.cliTools || "100+"}${c.reset}`);
        console.log(
          `  Testing & QA Tools:   ${c.amber}${data.counts.testingQa || "60+"}${c.reset}`,
        );
        console.log(`  Free Cloud Platforms: ${c.blue}${data.counts.freeCloud || "70+"}${c.reset}`);
        console.log(
          `  1-Click Boilerplates: ${c.green}${data.counts.boilerplates || "40+"}${c.reset}`,
        );
      }
      console.log(
        `  Audit Status:         ${c.green}🛡️ CI Health Audited (Zero Tracking Params)${c.reset}`,
      );
      await question(`\n  ${c.gray}Press Enter to continue...${c.reset}`);
    } else if (choice === "7") {
      // Open web app
      console.log("  🚀 Opening https://devshelf.ritualdev.in in your browser...");
      openUrl("https://devshelf.ritualdev.in");
      await question(`  ${c.gray}Press Enter to continue...${c.reset}`);
    }
  }
}

// CLI entry point
async function main() {
  const args = process.argv.slice(2);

  if (args.includes("-h") || args.includes("--help")) {
    printHelp();
    return;
  }

  if (args.includes("-v") || args.includes("--version")) {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
    console.log(`devshelf v${pkg.version}`);
    return;
  }

  const isJson = args.includes("--json");
  const isMarkdown = args.includes("--markdown") || args.includes("--md");
  const isShare = args.includes("--share");
  const shouldOpen = args.includes("--open");

  function getOption(flag, alias) {
    return getCliOption(args, flag, alias);
  }

  const tagFilter = getOption("--tag", "-t");
  const storageFilter = getOption("--free-tier-storage", "--storage");
  const categoryFilter = getOption("--category", "-c");

  const valueFlags = new Set([
    "-t",
    "--tag",
    "--free-tier-storage",
    "--storage",
    "-c",
    "--category",
    "--target",
    ...SUBMIT_VALUE_FLAGS,
  ]);

  const cleanArgs = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("-")) {
      if (valueFlags.has(a) && i + 1 < args.length && !args[i + 1].startsWith("-")) {
        i++;
      }
      continue;
    }
    cleanArgs.push(a);
  }
  const command = cleanArgs[0];

  if (command === "update" || command === "refresh") {
    if (!isJson) {
      printHeader();
      console.log(`  ${c.cyan}⚡ Refreshing catalog from live DevShelf directory...${c.reset}`);
    }

    try {
      const updated = await refreshCatalog();
      if (isJson) {
        console.log(
          JSON.stringify(
            {
              success: true,
              totalCount: updated.totalCount,
              milestone: updated.milestone,
              catalogSource: updated.catalogSource,
              catalogTimestamp: updated.catalogTimestamp,
              cachePath: getCacheFilePath(),
            },
            null,
            2,
          ),
        );
        return;
      }

      console.log(`  ${c.green}✔ Successfully refreshed DevShelf catalog!${c.reset}`);
      console.log(
        `    Total Resources:    ${c.purple}${c.bold}${updated.totalCount}${c.reset} (${updated.milestone})`,
      );
      console.log(`    Catalog Timestamp:  ${c.gray}${updated.catalogTimestamp}${c.reset}`);
      console.log(`    Catalog Source:     ${c.green}${updated.catalogSource}${c.reset}`);
      console.log(`    Local Cache File:   ${c.dim}${getCacheFilePath()}${c.reset}\n`);
    } catch (err) {
      if (isJson) {
        console.log(JSON.stringify({ success: false, error: err.message }, null, 2));
        process.exit(1);
      }
      console.log(`  ${c.red}✖ Failed to refresh catalog:${c.reset} ${err.message}`);
      console.log(
        `  ${c.gray}The CLI will continue using existing cached or bundled data.${c.reset}\n`,
      );
      process.exit(1);
    }
    return;
  }

  const data = await loadData();
  const resources = data.resources || [];

  if (!command) {
    if (!process.stdout.isTTY) {
      printHelp();
      return;
    }
    await runInteractiveTui(data);
    return;
  }

  if (command === "daily" || command === "today") {
    const isQuiet = args.includes("--quiet") || args.includes("-q");
    const daily = getDailyItem(resources);
    if (!daily || !daily.item) {
      console.error(`${c.red}Error:${c.reset} No catalog items available.`);
      process.exit(1);
    }
    const { date, item } = daily;

    if (isJson) {
      console.log(JSON.stringify({ date, item }, null, 2));
      return;
    }

    const url = getResourceUrl(item);
    const altStr = item.alternativeTo ? ` (⚡ Alt to ${item.alternativeTo})` : "";

    if (isQuiet) {
      console.log(
        `${c.purple}💡 DevShelf Daily:${c.reset} ${c.bold}${item.name}${c.reset}${c.cyan}${altStr}${c.reset} — ${item.description}`,
      );
      if (url) {
        console.log(`   ${c.underline}${c.blue}${url}${c.reset}`);
      }
      return;
    }

    printHeader();
    console.log(
      `  ${c.purple}${c.bold}📅 DevShelf Daily Discovery${c.reset} ${c.gray}— ${date}${c.reset}\n`,
    );
    printItemCard(item);

    console.log(`
  ${c.gray}💡 Add to your ${c.cyan}~/.zshrc${c.gray} or ${c.cyan}~/.bashrc${c.gray} for a new discovery on every tab:${c.reset}
  ${c.green}npx devshelf daily --quiet${c.reset}
`);

    if (shouldOpen) {
      openUrl(url);
    }
    return;
  }

  if (command === "search" || command === "find") {
    const query = cleanArgs.slice(1).join(" ");
    if (!query && !tagFilter && !storageFilter && !categoryFilter) {
      console.error(
        `${c.red}Error:${c.reset} Please specify a search term or filter. Example: devshelf search postgres --free-tier-storage 500mb`,
      );
      process.exit(1);
    }

    const searchOptions = {
      tags: tagFilter || undefined,
      freeTierStorage: storageFilter || undefined,
      category: categoryFilter || undefined,
    };

    const matches = searchItems(resources, query, searchOptions);

    if (isJson) {
      console.log(JSON.stringify(matches, null, 2));
      return;
    }

    const toSlug = (name) =>
      String(name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const topSlugs = matches
      .slice(0, 5)
      .map((m) => toSlug(m.name))
      .filter(Boolean);
    const shareUrl = topSlugs.length
      ? `https://devshelf.ritualdev.in/#collection=${topSlugs.join(",")}`
      : "";

    if (isMarkdown) {
      console.log(`### DevShelf Search: \`${query || "*"}\` (${matches.length} found)\n`);
      console.log("| Tool | Category | License | Free Tier | Link |");
      console.log("| :--- | :--- | :--- | :--- | :--- |");
      for (const item of matches.slice(0, 10)) {
        const cat = item.category || item.section || item.type || "Tool";
        const lic = item.license || "Free / Open";
        const ft = item.freeTier || "Open Source";
        const url = getResourceUrl(item) || "";
        console.log(`| **${item.name}** | ${cat} | ${lic} | ${ft} | ${url} |`);
      }
      if (shareUrl) {
        console.log(`\nShareable collection: ${shareUrl}`);
      }
      return;
    }

    printHeader();
    const filterClauses = [];
    if (tagFilter) filterClauses.push(`tag: "${tagFilter}"`);
    if (storageFilter) filterClauses.push(`storage >= ${storageFilter}`);
    if (categoryFilter) filterClauses.push(`category: "${categoryFilter}"`);
    const filterSummary = filterClauses.length > 0 ? ` [${filterClauses.join(", ")}]` : "";

    console.log(
      `  🔍 Search Results for "${c.bold}${query || "*"}${c.reset}"${filterSummary} (${matches.length} found):\n`,
    );

    matches.slice(0, 20).forEach((item, idx) => printItemCard(item, idx));

    if (matches.length > 20) {
      console.log(`\n  ${c.dim}... and ${matches.length - 20} more results.${c.reset}`);
    }

    if ((isShare || matches.length > 1) && shareUrl) {
      console.log(
        `\n  ${c.purple}🔗 Share collection:${c.reset} ${c.underline}${c.blue}${shareUrl}${c.reset}`,
      );
    }
    if (matches.length >= 2) {
      console.log(
        `  ${c.gray}Next: npx -y @ritualdev-lab/devshelf compare "${matches[0].name}" "${matches[1].name}" --markdown${c.reset}`,
      );
    }

    if (shouldOpen && matches.length > 0) {
      const url = getResourceUrl(matches[0]);
      console.log(`\n  🚀 Opening ${matches[0].name} (${url})...`);
      openUrl(url);
    }
    return;
  }

  if (command === "compare" || command === "stack" || command === "demo") {
    const requested =
      command === "demo" || cleanArgs.slice(1).length === 0
        ? ["Neon", "Supabase", "Turso"]
        : cleanArgs.slice(1, 4);

    const picked = [];
    const seenNames = new Set();
    for (const q of requested) {
      const lower = q.toLowerCase();
      const exact = resources.find((r) => String(r.name || "").toLowerCase() === lower);
      const match = exact || searchItems(resources, q)[0];
      if (match && !seenNames.has(match.name)) {
        seenNames.add(match.name);
        picked.push(match);
      }
    }

    if (picked.length === 0) {
      console.error(`${c.red}Error:${c.reset} No matching tools found for comparison.`);
      process.exit(1);
    }

    const toSlug = (name) =>
      String(name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const slugs = picked.map((p) => toSlug(p.name)).filter(Boolean);
    const collectionUrl = `https://devshelf.ritualdev.in/#collection=${slugs.join(",")}`;
    const compareUrl = `https://devshelf.ritualdev.in/#compare=${slugs.join(",")}`;

    const rows = picked.map((item) => ({
      name: item.name,
      slug: toSlug(item.name),
      category: item.category || item.section || item.type || "Tool",
      license: item.license || "Open / Free Tier",
      stack:
        item.language ||
        (Array.isArray(item.techStack) ? item.techStack.join(", ") : "Multi-platform"),
      mcpSupported: Boolean(
        item.mcp ||
          item.mcpCommand ||
          (Array.isArray(item.statusTags) && item.statusTags.some((t) => /mcp/i.test(t))),
      ),
      freeTier: item.freeTier || "100% Free Open Source",
      maintenance:
        item.linkHealth?.status ||
        (item.lastCheckedAt || item.last_checked
          ? `checked (${item.lastCheckedAt || item.last_checked})`
          : "CI Audited"),
      url: getResourceUrl(item) || "",
    }));

    if (isJson) {
      console.log(
        JSON.stringify(
          {
            collectionUrl,
            compareUrl,
            tools: rows,
            nextCommand: `npx -y @ritualdev-lab/devshelf explain "${rows[0].name}"`,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (isMarkdown) {
      console.log(`### DevShelf Tool Comparison (${rows.map((r) => r.name).join(" vs ")})\n`);
      console.log(`| Metric | ${rows.map((r) => `**${r.name}**`).join(" | ")} |`);
      console.log(`| :--- | ${rows.map(() => ":---").join(" | ")} |`);
      console.log(`| Category | ${rows.map((r) => r.category).join(" | ")} |`);
      console.log(`| License | ${rows.map((r) => r.license).join(" | ")} |`);
      console.log(`| Stack | ${rows.map((r) => r.stack).join(" | ")} |`);
      console.log(
        `| MCP Support | ${rows.map((r) => (r.mcpSupported ? "Yes" : "No")).join(" | ")} |`,
      );
      console.log(`| Free Tier | ${rows.map((r) => r.freeTier).join(" | ")} |`);
      console.log(`| Link Health | ${rows.map((r) => r.maintenance).join(" | ")} |`);
      console.log(`\n- **Shareable Collection:** ${collectionUrl}`);
      console.log(`- **Live Side-by-Side Matrix:** ${compareUrl}`);
      console.log(`- **Next Step:** \`npx -y @ritualdev-lab/devshelf explain "${rows[0].name}"\``);
      return;
    }

    printHeader();
    console.log(
      `  ⚖️  ${c.bold}Side-by-Side Comparison${c.reset}: ${rows.map((r) => `${c.cyan}${r.name}${c.reset}`).join(" vs ")}\n`,
    );
    for (const r of rows) {
      console.log(`  • ${c.bold}${r.name}${c.reset} ${c.gray}[${r.category}]${c.reset}`);
      console.log(
        `    License: ${r.license} | Stack: ${r.stack} | MCP: ${r.mcpSupported ? "Yes" : "No"} | Health: ${r.maintenance}`,
      );
      console.log(`    Free Tier: ${c.green}${r.freeTier}${c.reset}`);
      console.log(`    URL: ${c.underline}${c.blue}${r.url}${c.reset}`);
    }
    console.log(
      `\n  🔗 ${c.purple}Share Collection:${c.reset} ${c.underline}${c.blue}${collectionUrl}${c.reset}`,
    );
    console.log(
      `  👉 ${c.gray}Next: npx -y @ritualdev-lab/devshelf compare "${rows.map((r) => r.name).join('" "')}" --markdown${c.reset}\n`,
    );
    return;
  }

  if (command === "list") {
    const catQuery = (cleanArgs[1] || "").toLowerCase();
    const filtered = catQuery
      ? resources.filter(
          (r) =>
            (r.type || "").toLowerCase().includes(catQuery) ||
            (r.category || "").toLowerCase().includes(catQuery) ||
            (r.section || "").toLowerCase().includes(catQuery),
        )
      : resources;

    if (isJson) {
      console.log(JSON.stringify(filtered, null, 2));
      return;
    }

    printHeader();
    console.log(
      `  📂 Listing resources ${catQuery ? `matching "${catQuery}"` : "all"} (${filtered.length} items):\n`,
    );
    filtered.slice(0, 25).forEach((item, idx) => printItemCard(item, idx));
    return;
  }

  if (command === "random") {
    if (!resources || resources.length === 0) {
      console.error(`${c.red}Error:${c.reset} No catalog items available.`);
      process.exit(1);
    }
    const item = resources[Math.floor(Math.random() * resources.length)];
    if (isJson) {
      console.log(JSON.stringify(item, null, 2));
      return;
    }

    printHeader();
    console.log("  🎲 Random Pick:");
    printItemCard(item);

    if (shouldOpen) {
      openUrl(getResourceUrl(item));
    }
    return;
  }

  if (command === "stats") {
    const reposCount =
      data.reposCount ||
      data.facets?.repos ||
      data.counts?.repos ||
      resources.filter((r) => Boolean(r.repo)).length;
    const statsObj = {
      total: data.totalCount || resources.length,
      repos: reposCount,
      milestone: data.milestone || "530+",
      catalogSource: data.catalogSource || "bundled",
      catalogTimestamp: data.catalogTimestamp || data.updatedAt || null,
      cacheAgeHours: data.cacheAgeHours ?? null,
      cachePath: getCacheFilePath(),
      ...(data.counts || {}),
    };

    if (isJson) {
      console.log(JSON.stringify(statsObj, null, 2));
      return;
    }

    printHeader();
    console.log("  📊 DevShelf Catalog Telemetry:");
    console.log(
      `  Total Resources:      ${c.purple}${c.bold}${data.totalCount || resources.length}${c.reset}`,
    );
    console.log(`  GitHub Repositories:  ${c.cyan}${reposCount}${c.reset}`);
    console.log(`  Catalog Source:       ${c.green}${data.catalogSource || "bundled"}${c.reset}`);
    if (data.catalogTimestamp) {
      console.log(`  Catalog Timestamp:    ${c.gray}${data.catalogTimestamp}${c.reset}`);
    }
    if (data.cacheAgeHours != null) {
      console.log(`  Cache Age:            ${c.gray}${data.cacheAgeHours}h${c.reset}`);
    }
    console.log(`  Cache Location:       ${c.dim}${getCacheFilePath()}${c.reset}`);
    if (data.counts) {
      console.log(`  Public Free APIs:     ${c.green}${data.counts.apis || "90+"}${c.reset}`);
      console.log(`  AI & Local LLMs:      ${c.purple}${data.counts.aiTools || "80+"}${c.reset}`);
      console.log(`  CLI Utilities:        ${c.cyan}${data.counts.cliTools || "100+"}${c.reset}`);
      console.log(`  Testing & QA Tools:   ${c.amber}${data.counts.testingQa || "60+"}${c.reset}`);
      console.log(`  Free Cloud Platforms: ${c.blue}${data.counts.freeCloud || "70+"}${c.reset}`);
      console.log(
        `  1-Click Boilerplates: ${c.green}${data.counts.boilerplates || "40+"}${c.reset}`,
      );
    }
    console.log(
      `\n  ${c.gray}⭐ Enjoying DevShelf? Star us at https://github.com/RitualDev-Lab/DevShelf${c.reset}`,
    );
    return;
  }

  if (command === "sponsors" || command === "patrons" || command === "patron") {
    const sponsorsData = await loadSponsors();
    if (isJson) {
      console.log(JSON.stringify(sponsorsData, null, 2));
      return;
    }

    printHeader();
    console.log(
      `  💖 ${c.bold}DevShelf Wall of Patrons${c.reset} ${c.gray}— Verified Zero-Paywall Backers${c.reset}\n`,
    );

    const stats = sponsorsData.stats || {};
    const totalPatrons =
      stats.totalPatrons ?? (sponsorsData.patrons ? sponsorsData.patrons.length : 0);
    const poolUSD = stats.totalContributedUSD ?? 0;
    const poolINR = stats.totalContributedINR ?? 0;

    console.log(
      `  Total Patrons: ${c.bold}${c.purple}${totalPatrons}${c.reset}  │  Ledger Pool: ${c.bold}${c.green}$${poolUSD} USD${c.reset} (~₹${poolINR.toLocaleString()})\n`,
    );

    if (!sponsorsData.patrons || sponsorsData.patrons.length === 0) {
      console.log(`  ${c.purple}🏆 Founding Sponsor Slot #1 is OPEN!${c.reset}`);
      console.log(
        `  ${c.dim}Radical transparency: No sponsors yet. Be the very first backer to claim the #1 spot on DevShelf.${c.reset}\n`,
      );
    } else {
      sponsorsData.patrons.forEach((p, idx) => {
        const rank = p.rank || idx + 1;
        let medal = `#${rank}`;
        if (rank === 1) medal = "🥇 #1";
        else if (rank === 2) medal = "🥈 #2";
        else if (rank === 3) medal = "🥉 #3";

        let tierTag = `${c.purple}⚡ Supporter${c.reset}`;
        if (p.tier === "gold") tierTag = `${c.amber}👑 Gold Patron${c.reset}`;
        else if (p.tier === "silver") tierTag = `${c.cyan}🛡️ Silver Backer${c.reset}`;

        const handleStr = p.github ? ` (@${p.github})` : "";
        const amtStr = `$${p.amountUSD} USD`;

        console.log(
          `  ${c.bold}${medal.padEnd(6)}${c.reset} ${c.bold}${p.name}${c.reset}${c.cyan}${handleStr}${c.reset}  ${tierTag}  ${c.green}${amtStr}${c.reset}`,
        );
        if (p.comment) {
          console.log(`         ${c.dim}"${p.comment}"${c.reset}`);
        }
        console.log();
      });
    }

    console.log(
      `  ${c.dim}ℹ️  Editorial Independence: Sponsoring does not bypass DevShelf zero-paywall audits or organic ranking.${c.reset}\n`,
    );
    console.log(
      `  ${c.gray}Become a verified backer & receive instant badge embed code:${c.reset}`,
    );
    console.log(
      `  👉 ${c.underline}${c.blue}https://devshelf.ritualdev.in/sponsors.html${c.reset}\n`,
    );

    if (shouldOpen) {
      openUrl("https://devshelf.ritualdev.in/sponsors.html");
    }
    return;
  }

  if (command === "newsletter") {
    const nlData = await loadNewsletter();
    if (!nlData || !Array.isArray(nlData.issues) || nlData.issues.length === 0) {
      console.error(`${c.red}Error:${c.reset} Could not load DevShelf Weekly newsletter editions.`);
      process.exit(1);
    }

    const latest = nlData.issues[0];

    if (isJson) {
      console.log(
        JSON.stringify(
          {
            name: nlData.name,
            tagline: nlData.tagline,
            website: nlData.website,
            feedUrl: nlData.feedUrl,
            stats: nlData.stats,
            latestIssue: latest,
            allIssues: nlData.issues,
          },
          null,
          2,
        ),
      );
      return;
    }

    printHeader();
    console.log(`  📬 ${c.bold}${c.purple}DevShelf Weekly${c.reset} — Curated Zero-Paywall Tools`);
    console.log(`     ${c.gray}${nlData.tagline}${c.reset}\n`);

    console.log(`  ${c.bold}📅 ${latest.title}${c.reset} ${c.gray}(${latest.date})${c.reset}`);
    console.log(`  ${c.dim}${latest.summary}${c.reset}\n`);

    if (latest.sponsor) {
      console.log(
        `  ${c.amber}⚡ Issue Sponsor: ${c.bold}${latest.sponsor.name}${c.reset} ${c.gray}— ${latest.sponsor.tagline}${c.reset}`,
      );
      console.log(`     Perk: ${latest.sponsor.perk}`);
      console.log(`     URL:  ${c.underline}${c.blue}${latest.sponsor.url}${c.reset}\n`);
    }

    console.log(`  ${c.bold}🛠️ Top 5 Zero-Paywall Tools This Week:${c.reset}`);
    (latest.featuredTools || []).slice(0, 5).forEach((tool, idx) => {
      const badge = tool.badge ? ` ${c.cyan}[${tool.badge}]${c.reset}` : "";
      console.log(
        `   ${idx + 1}. ${c.bold}${tool.name}${c.reset}${badge} ${c.gray}(${tool.category})${c.reset}`,
      );
      console.log(`      ${tool.description}`);
      console.log(`      ${c.underline}${c.blue}${tool.url}${c.reset}`);
    });
    console.log();

    if (latest.perkOfTheWeek) {
      console.log(
        `  🎁 ${c.green}${c.bold}Perk of the Week:${c.reset} ${latest.perkOfTheWeek.title}`,
      );
      console.log(`     ${latest.perkOfTheWeek.description}`);
      console.log(`     ${c.underline}${c.blue}${latest.perkOfTheWeek.url}${c.reset}\n`);
    }

    console.log(
      `  ${c.gray}Active Subscribers: ${c.bold}${nlData.stats?.activeSubscribers?.toLocaleString() || "2,800+"}${c.reset} engineers`,
    );
    console.log(`  📡 W3C RSS Feed:    ${c.underline}${c.blue}${nlData.feedUrl}${c.reset}`);
    console.log(`  🌐 Web Archive:     ${c.underline}${c.blue}${nlData.website}${c.reset}\n`);

    if (shouldOpen) {
      openUrl(nlData.website);
    }
    return;
  }

  if (command === "contribute" || command === "matchmaker") {
    const query = cleanArgs.slice(1).join(" ").toLowerCase();
    const mmData = await loadMatchmakerData();
    if (!mmData || !Array.isArray(mmData.projects)) {
      console.error(`${c.red}Error:${c.reset} Could not load Matchmaker telemetry data.`);
      process.exit(1);
    }

    let filtered = mmData.projects;
    if (query) {
      filtered = filtered.filter((p) => {
        const name = (p.name || "").toLowerCase();
        const lang = (p.language || "").toLowerCase();
        const seeking = (p.seeking || "").toLowerCase();
        const tech = Array.isArray(p.techStack) ? p.techStack.join(" ").toLowerCase() : "";
        return (
          name.includes(query) ||
          lang.includes(query) ||
          seeking.includes(query) ||
          tech.includes(query)
        );
      });
    }

    if (isJson) {
      console.log(JSON.stringify(filtered, null, 2));
      return;
    }

    printHeader();
    console.log(`  🤝 Contributor Matchmaker (${filtered.length} active projects found):\n`);
    filtered.forEach((p, idx) => printMatchmakerProject(p, idx));

    if (shouldOpen && filtered.length > 0) {
      const firstIssue = filtered[0].issues?.[0]?.url || filtered[0].repo;
      openUrl(firstIssue);
    }
    return;
  }

  if (command === "explain" || command === "info" || command === "show") {
    const targetName = cleanArgs.slice(1).join(" ").trim().toLowerCase();
    if (!targetName) {
      console.error(
        `${c.red}Error:${c.reset} Please specify a tool name to explain. Example: devshelf explain ollama`,
      );
      process.exit(1);
    }

    const item =
      resources.find((r) => r.name.toLowerCase() === targetName) ||
      resources.find((r) => r.name.toLowerCase().includes(targetName));

    if (!item) {
      console.error(`${c.red}Error:${c.reset} Could not find resource matching "${targetName}"`);
      process.exit(1);
    }

    if (isJson) {
      console.log(JSON.stringify(item, null, 2));
      return;
    }

    printHeader();
    printDeepExplainer(item);

    if (shouldOpen) {
      const slug = String(item.name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const targetUrl = `https://devshelf.ritualdev.in/#${slug}`;
      console.log(`  🚀 Opening ${item.name} (${targetUrl})...`);
      openUrl(targetUrl);
    }
    return;
  }

  if (command === "open") {
    const targetName = cleanArgs.slice(1).join(" ").trim().toLowerCase();
    if (!targetName) {
      console.error(
        `${c.red}Error:${c.reset} Please specify a resource name to open. Example: devshelf open bruno`,
      );
      process.exit(1);
    }

    const item =
      resources.find((r) => r.name.toLowerCase() === targetName) ||
      resources.find((r) => r.name.toLowerCase().includes(targetName));

    if (!item) {
      console.error(`${c.red}Error:${c.reset} Could not find resource matching "${targetName}"`);
      process.exit(1);
    }

    const url = getResourceUrl(item);
    console.log(`  🚀 Opening ${item.name} (${url})...`);
    openUrl(url);
    return;
  }

  if (command === "submit") {
    printHeader();
    console.log(`  🚀 ${c.bold}DevShelf Terminal Submission Wizard${c.reset}\n`);

    const submitOptions = parseSubmitOptions(args);

    // Interactive prompt if required fields are missing
    const needsDescPrompt = !["perks", "perk", "boilerplates", "boilerplate"].includes(
      submitOptions.category.toLowerCase(),
    );
    if (
      !submitOptions.name ||
      (!submitOptions.url && !submitOptions.repo) ||
      (needsDescPrompt && !submitOptions.description)
    ) {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      const question = (q) => new Promise((res) => rl.question(q, res));

      if (!submitOptions.name) {
        submitOptions.name = (
          await question(`  ${c.cyan}?${c.reset} Tool Name (e.g. Supabase, Bruno): `)
        ).trim();
      }
      if (!submitOptions.url && !submitOptions.repo) {
        submitOptions.url = (
          await question(`  ${c.cyan}?${c.reset} Official Website or GitHub URL: `)
        ).trim();
      }
      if (!submitOptions.description) {
        submitOptions.description = (
          await question(`  ${c.cyan}?${c.reset} Short Description: `)
        ).trim();
      }
      if (!submitOptions.freeTier) {
        submitOptions.freeTier =
          (
            await question(
              `  ${c.cyan}?${c.reset} Free Tier Allowance (e.g. 500MB free DB, 100% free open-source): `,
            )
          ).trim() || "100% Free Open Source";
      }

      const catAnswer = (
        await question(
          `  ${c.cyan}?${c.reset} Category (ai-tools, cli-tools, apis, free-cloud, testing-qa, boilerplates, perks, contributors-wanted) [default: ${submitOptions.category}]: `,
        )
      ).trim();
      if (catAnswer) submitOptions.category = catAnswer;

      rl.close();
    }

    if (!submitOptions.name || (!submitOptions.url && !submitOptions.repo)) {
      console.error(`\n  ${c.red}Error:${c.reset} Name and URL are required to submit.`);
      process.exit(1);
    }

    let built;
    try {
      built = buildSubmissionEntry(submitOptions);
    } catch (err) {
      console.error(`\n  ${c.red}Error:${c.reset} ${err.message}`);
      process.exit(1);
    }

    const { shelfFile, entry: submissionEntry } = built;
    const shelfDir = path.resolve(process.cwd(), "shelf");
    const targetPath = path.resolve(shelfDir, shelfFile);
    const isLocalRepo = path.dirname(targetPath) === shelfDir && fs.existsSync(targetPath);

    if (isLocalRepo) {
      try {
        const raw = fs.readFileSync(targetPath, "utf8");
        const items = JSON.parse(raw.replace(/^\uFEFF/, ""));
        // Check for duplicates
        if (items.some((i) => (i.name || "").toLowerCase() === submitOptions.name.toLowerCase())) {
          console.log(
            `\n  ⚠️ ${c.amber}Warning:${c.reset} Tool "${submitOptions.name}" already exists in shelf/${shelfFile}.`,
          );
          return;
        }
        items.push(submissionEntry);
        items.sort((a, b) => a.name.localeCompare(b.name));
        fs.writeFileSync(targetPath, `${JSON.stringify(items, null, 2)}\n`, "utf8");
        console.log(
          `\n  ✅ Added ${c.bold}${submitOptions.name}${c.reset} to ${c.cyan}shelf/${shelfFile}${c.reset}!`,
        );
        console.log("\n  👉 Run git commit and create your pull request:");
        console.log(
          `     ${c.gray}git checkout -b add-${submitOptions.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}${c.reset}`,
        );
        console.log(`     ${c.gray}git add shelf/${shelfFile}${c.reset}`);
        console.log(
          `     ${c.gray}git commit -m "feat(shelf): add ${submitOptions.name} to ${shelfFile}"${c.reset}`,
        );
        console.log(
          `     ${c.gray}gh pr create --title "Add ${submitOptions.name}" --body "Submitting ${submitOptions.name} to DevShelf via terminal CLI"${c.reset}\n`,
        );
        return;
      } catch (err) {
        console.error(`  ${c.red}Failed to write locally:${c.reset}`, err.message);
      }
    }

    // External submission: generate 1-click GitHub Pull Request / Issue Web URL
    const primaryUrl = submitOptions.url || submitOptions.repo;
    console.log(`\n  ✨ ${c.green}Submission Validated!${c.reset}`);
    const prBody = encodeURIComponent(
      `### 🚀 New Tool Submission via DevShelf CLI\n\n- **Name**: ${submitOptions.name}\n- **URL**: ${primaryUrl}\n- **Category**: \`shelf/${shelfFile}\`\n- **Description**: ${submitOptions.description}\n- **Free Tier**: ${submitOptions.freeTier}\n\n*Submitted via \`npx devshelf submit\`*`,
    );
    const githubPrUrl = `https://github.com/RitualDev-Lab/DevShelf/issues/new?title=${encodeURIComponent(`[Submission]: ${submitOptions.name}`)}&body=${prBody}&labels=resource-submission`;

    console.log("  👉 Submit directly to the DevShelf GitHub Repository:");
    console.log(`     ${c.underline}${c.blue}${githubPrUrl}${c.reset}\n`);

    openUrl(githubPrUrl);
    return;
  }

  if (command === "companion") {
    const { startCompanion } = await import("./companion.js");
    await startCompanion(cleanArgs.slice(1));
    return;
  }

  if (command === "playground") {
    const { openPlayground } = await import("./companion.js");
    openPlayground();
    return;
  }

  if (command === "mcp") {
    const { startMcpServer } = await import("./mcp.js");
    startMcpServer();
    return;
  }

  if (command === "install" || command === "add") {
    const toolSlug = cleanArgs[1];
    const targetOption = getOption("--target") || getOption("--client");
    const dryRun = args.includes("--dry-run");
    const workspace = args.includes("--workspace") || args.includes("-w");

    const { installMcpServer, VERIFIED_MCP_REGISTRY } = await import("./lib/mcp-installer.js");

    if (!toolSlug) {
      printHeader();
      console.log(`\n  ${c.bold}⚡ 1-Click MCP Registry Installer${c.reset}`);
      console.log(
        `  ${c.gray}Auto-detects and merges verified MCP configs into Claude Desktop, Cursor, Windsurf, Zed & VS Code.${c.reset}\n`,
      );
      console.log(
        `  ${c.amber}Usage:${c.reset} ${c.green}npx devshelf install <tool-slug> [options]${c.reset}\n`,
      );
      console.log(`  ${c.cyan}Popular Verified MCP Tools:${c.reset}`);
      for (const [slug, meta] of Object.entries(VERIFIED_MCP_REGISTRY)) {
        console.log(
          `    • ${c.bold}${c.green}${slug.padEnd(16)}${c.reset} ${c.gray}${meta.description}${c.reset}`,
        );
      }
      console.log(
        `\n  ${c.gray}Options: --target auto|all|claude,cursor,windsurf,zed,vscode | --workspace | --dry-run${c.reset}\n`,
      );
      return;
    }

    const result = installMcpServer(toolSlug, {
      target: targetOption,
      autoDetect: !targetOption && !dryRun,
      dryRun,
      workspace,
    });

    if (isJson) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    printHeader();
    console.log(`\n  ${c.bold}⚡ 1-Click MCP Registry Installer${c.reset}`);
    console.log(
      `  Configuring: ${c.bold}${c.green}${result.definition.name}${c.reset} (${c.cyan}${result.definition.serverKey}${c.reset})`,
    );
    console.log(
      `  Command:     ${c.gray}${result.definition.config.command} ${result.definition.config.args.join(" ")}${c.reset}\n`,
    );

    if (result.noClientsDetected) {
      console.log(`  ${c.amber}⚠️  No local IDE MCP directories detected automatically.${c.reset}`);
      console.log(
        `  ${c.gray}Run with --target claude|cursor|windsurf|zed|vscode|all or --dry-run to preview config.${c.reset}\n`,
      );
      return;
    }

    const clientLabels = {
      claude: "Claude Desktop",
      cursor: "Cursor",
      windsurf: "Windsurf",
      zed: "Zed",
      vscode: "VS Code",
    };

    for (const res of result.results) {
      const clientLabel = clientLabels[res.client] || res.client;
      if (res.success) {
        const actionLabel =
          res.action === "dry-run"
            ? "[dry-run]"
            : res.action === "updated"
              ? "Updated"
              : "Installed";
        console.log(
          `  ${c.green}✔${c.reset} ${c.bold}${clientLabel.padEnd(16)}${c.reset} ${c.green}${actionLabel}${c.reset} → ${c.gray}${res.path}${res.backupPath ? " (backup created)" : ""}${c.reset}`,
        );
      } else {
        console.log(
          `  ${c.red}✖${c.reset} ${c.bold}${clientLabel.padEnd(16)}${c.reset} ${c.red}Failed${c.reset} (${res.error})`,
        );
      }
    }

    console.log(`\n  ${c.purple}✨ Done! Restart your AI client to activate.${c.reset}\n`);
    return;
  }

  if (command === "uninstall" || command === "remove") {
    const toolSlug = cleanArgs[1];
    if (!toolSlug) {
      console.error(
        `${c.red}Error:${c.reset} Please specify tool slug to uninstall. Example: npx devshelf uninstall filesystem`,
      );
      process.exit(1);
    }
    const { uninstallMcpServer } = await import("./lib/mcp-installer.js");
    const targetOption = getOption("--target");
    const workspace = args.includes("--workspace") || args.includes("-w");
    const res = uninstallMcpServer(toolSlug, { target: targetOption, workspace });

    if (isJson) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    printHeader();
    console.log(
      `\n  ${c.bold}🗑️  MCP Server Uninstaller${c.reset}: ${c.amber}${toolSlug}${c.reset}\n`,
    );
    for (const r of res.results) {
      const clientLabel =
        r.client === "claude" ? "Claude Desktop" : r.client === "cursor" ? "Cursor" : "Windsurf";
      if (r.action === "removed") {
        console.log(
          `  ${c.green}✔${c.reset} ${c.bold}${clientLabel.padEnd(16)}${c.reset} Removed from ${c.gray}${r.path}${c.reset}`,
        );
      } else {
        console.log(
          `  ${c.gray}•${c.reset} ${c.bold}${clientLabel.padEnd(16)}${c.reset} Not found in ${c.gray}${r.path}${c.reset}`,
        );
      }
    }
    console.log(`\n  ${c.green}✨ Uninstallation complete.${c.reset}\n`);
    return;
  }

  if (command === "mcp:list" || command === "mcp:installed") {
    const { listInstalledMcpServers } = await import("./lib/mcp-installer.js");
    const workspace = args.includes("--workspace") || args.includes("-w");
    const installed = listInstalledMcpServers({ workspace });

    if (isJson) {
      console.log(JSON.stringify(installed, null, 2));
      return;
    }

    printHeader();
    console.log(`\n  ${c.bold}🔌 Installed MCP Servers Across AI Clients${c.reset}\n`);
    for (const [client, data] of Object.entries(installed)) {
      const clientLabel =
        client === "claude" ? "Claude Desktop" : client === "cursor" ? "Cursor" : "Windsurf";
      const serverNames = Object.keys(data.servers);
      console.log(`  ${c.bold}${c.cyan}${clientLabel}${c.reset} ${c.gray}(${data.path})${c.reset}`);
      if (serverNames.length === 0) {
        console.log(`    ${c.gray}No MCP servers configured.${c.reset}`);
      } else {
        for (const name of serverNames) {
          const cfg = data.servers[name];
          console.log(
            `    • ${c.green}${c.bold}${name.padEnd(16)}${c.reset} ${c.gray}${cfg.command || "npx"} ${(cfg.args || []).join(" ")}${c.reset}`,
          );
        }
      }
      console.log();
    }
    return;
  }

  // Fallback: assume search
  const matches = searchItems(resources, command);
  printHeader();
  console.log(
    `  🔍 Search Results for "${c.bold}${command}${c.reset}" (${matches.length} found):\n`,
  );
  matches.slice(0, 15).forEach((item, idx) => printItemCard(item, idx));
}

main().catch((err) => {
  console.error(`${c.red}DevShelf CLI Error:${c.reset}`, err.message);
  process.exit(1);
});
