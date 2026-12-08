import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { computeToolAgentMetrics, toBadgeSlug } from "./agent-trust-metrics.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const BADGES_DIR = path.join(ROOT_DIR, "site", "api", "v1", "badges");

export interface BadgeOptions {
  name?: string;
  handle?: string;
  tier?: "enterprise" | "gold" | "silver" | "bronze" | "supporter";
  amountUSD?: number;
  style?: "pill" | "card";
}

function escapeXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function generatePillBadgeSvg(options: BadgeOptions): string {
  const tier =
    options.tier ||
    (options.amountUSD && options.amountUSD >= 250
      ? "enterprise"
      : options.amountUSD && options.amountUSD >= 100
        ? "gold"
        : options.amountUSD && options.amountUSD >= 50
          ? "silver"
          : "bronze");

  let rightBg = "#7c3aed";
  let rightText = "☕ Supporter";
  let borderColor = "rgba(168, 85, 247, 0.4)";

  if (tier === "enterprise") {
    rightBg = "#4338ca";
    rightText = "👑 Enterprise";
    borderColor = "rgba(245, 158, 11, 0.85)";
  } else if (tier === "gold") {
    rightBg = "#b45309";
    rightText = "👑 Gold Patron";
    borderColor = "rgba(245, 158, 11, 0.5)";
  } else if (tier === "silver") {
    rightBg = "#334155";
    rightText = "🛡️ Silver Backer";
    borderColor = "rgba(148, 163, 184, 0.5)";
  } else if (tier === "bronze") {
    rightBg = "#9a3412";
    rightText = "⚡ Supporter";
    borderColor = "rgba(249, 115, 22, 0.5)";
  }

  const safeLabel = escapeXml(rightText);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="28" viewBox="0 0 220 28" role="img" aria-label="DevShelf Sponsor: ${safeLabel}">
  <defs>
    <clipPath id="pill-clip">
      <rect width="220" height="28" rx="6" fill="#fff"/>
    </clipPath>
  </defs>
  <g clip-path="url(#pill-clip)">
    <rect width="105" height="28" fill="#0f172a"/>
    <rect x="105" width="115" height="28" fill="${rightBg}"/>
    <rect width="220" height="28" fill="none" stroke="${borderColor}" stroke-width="2"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11" font-weight="700">
    <text x="52" y="18" fill="#e2e8f0">💖 DevShelf</text>
    <text x="162" y="18" fill="#ffffff">${safeLabel}</text>
  </g>
</svg>`;
}

export function generateCardBadgeSvg(options: BadgeOptions): string {
  const tier =
    options.tier ||
    (options.amountUSD && options.amountUSD >= 250
      ? "enterprise"
      : options.amountUSD && options.amountUSD >= 100
        ? "gold"
        : options.amountUSD && options.amountUSD >= 50
          ? "silver"
          : "bronze");
  const rawName = options.name || (options.handle ? `@${options.handle}` : "DevShelf Patron");
  const safeName = escapeXml(rawName);

  let borderStart = "#f59e0b";
  let tierLabel = "Gold Patron ★ Verified Sponsor";
  let tierBadgeBg = "#78350f";
  let tierBadgeText = "#fde68a";
  let icon = "👑";

  if (tier === "enterprise") {
    borderStart = "#f59e0b";
    tierLabel = "Enterprise Placement ★ Verified";
    tierBadgeBg = "#4338ca";
    tierBadgeText = "#fde047";
    icon = "👑";
  } else if (tier === "silver") {
    borderStart = "#94a3b8";
    tierLabel = "Silver Backer ★ Verified Sponsor";
    tierBadgeBg = "#1e293b";
    tierBadgeText = "#e2e8f0";
    icon = "🛡️";
  } else if (tier === "bronze" || tier === "supporter") {
    borderStart = "#a855f7";
    tierLabel = "Dev Supporter ★ Verified Sponsor";
    tierBadgeBg = "#581c87";
    tierBadgeText = "#f3e8ff";
    icon = "💖";
  }

  const safeTierLabel = escapeXml(tierLabel);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="92" viewBox="0 0 380 92" fill="none" role="img" aria-label="DevShelf Sponsor Card: ${safeName}">
  <defs>
    <linearGradient id="card-bg" x1="0" y1="0" x2="380" y2="92" gradientUnits="userSpaceOnUse">
      <stop stop-color="#090d16"/>
      <stop offset="1" stop-color="#111827"/>
    </linearGradient>
    <linearGradient id="card-border" x1="0" y1="0" x2="380" y2="92" gradientUnits="userSpaceOnUse">
      <stop stop-color="${borderStart}" stop-opacity="0.8"/>
      <stop offset="1" stop-color="#8b5cf6" stop-opacity="0.4"/>
    </linearGradient>
  </defs>
  <rect width="380" height="92" rx="14" fill="url(#card-bg)"/>
  <rect x="0.5" y="0.5" width="379" height="91" rx="13.5" stroke="url(#card-border)"/>
  <circle cx="46" cy="46" r="23" fill="#0f172a" stroke="${borderStart}" stroke-width="1.5"/>
  <text x="46" y="53" font-size="20" text-anchor="middle">${icon}</text>
  <g font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
    <text x="82" y="34" fill="#ffffff" font-size="14" font-weight="700">${safeName}</text>
    <text x="82" y="53" fill="${borderStart}" font-size="11" font-weight="600">${safeTierLabel}</text>
    <text x="82" y="73" fill="#64748b" font-family="monospace" font-size="10">devshelf.ritualdev.in/sponsors</text>
  </g>
  <rect x="302" y="16" width="62" height="20" rx="10" fill="${tierBadgeBg}" stroke="${borderStart}" stroke-width="1"/>
  <text x="333" y="30" fill="${tierBadgeText}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="10" font-weight="700" text-anchor="middle">✓ Backer</text>
</svg>`;
}

export function generateDirectoryBadgeSvg(
  type: "featured" | "verified-free" | "zero-paywall" | "free-alternative" = "featured",
  customText?: string,
): string {
  let rightBg = "#7928ca";
  let rightText = "⭐ Featured";
  let borderColor = "rgba(168, 85, 247, 0.4)";
  let totalWidth = 168;
  const leftWidth = 78;
  let rightWidth = 90;
  let textX = 123;

  if (type === "verified-free") {
    rightBg = "#059669";
    rightText = "✓ Verified Free";
    borderColor = "rgba(16, 185, 129, 0.4)";
    totalWidth = 186;
    rightWidth = 108;
    textX = 132;
  } else if (type === "zero-paywall") {
    rightBg = "#0284c7";
    rightText = "💎 Zero Paywall";
    borderColor = "rgba(14, 165, 233, 0.4)";
    totalWidth = 194;
    rightWidth = 116;
    textX = 136;
  } else if (type === "free-alternative") {
    rightBg = "#d97706";
    rightText = customText ? `⚡ Free ${customText} Alt` : "⚡ Free Alternative";
    borderColor = "rgba(245, 158, 11, 0.4)";
    const calcWidth = Math.max(120, rightText.length * 8 + 18);
    rightWidth = calcWidth;
    totalWidth = leftWidth + rightWidth;
    textX = leftWidth + rightWidth / 2;
  }

  const safeLabel = escapeXml(rightText);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="24" viewBox="0 0 ${totalWidth} 24" role="img" aria-label="DevShelf: ${safeLabel}">
  <defs>
    <clipPath id="devshelf-${type}-clip">
      <rect width="${totalWidth}" height="24" rx="5" fill="#fff"/>
    </clipPath>
  </defs>
  <g clip-path="url(#devshelf-${type}-clip)">
    <rect width="${leftWidth}" height="24" fill="#0f172a"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="24" fill="${rightBg}"/>
    <rect width="${totalWidth}" height="24" fill="none" stroke="${borderColor}" stroke-width="1.5"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11" font-weight="700">
    <text x="39" y="16" fill="#e2e8f0">📚 DevShelf</text>
    <text x="${textX}" y="16" fill="#ffffff">${safeLabel}</text>
  </g>
</svg>`;
}

export function generateSecuredByAgentShieldSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="186" height="28" viewBox="0 0 186 28" role="img" aria-label="Secured by AgentShield">
  <defs>
    <clipPath id="sec-agentshield-clip">
      <rect width="186" height="28" rx="6" fill="#fff"/>
    </clipPath>
  </defs>
  <g clip-path="url(#sec-agentshield-clip)">
    <rect width="84" height="28" fill="#0f172a"/>
    <rect x="84" width="102" height="28" fill="#059669"/>
    <rect width="186" height="28" fill="none" stroke="rgba(16, 185, 129, 0.4)" stroke-width="2"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11" font-weight="700">
    <text x="42" y="18" fill="#e2e8f0">🛡️ AgentShield</text>
    <text x="135" y="18" fill="#ffffff">🔒 Secured</text>
  </g>
</svg>`;
}

export function generateMonetizedWithMcpSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="28" viewBox="0 0 176 28" role="img" aria-label="Monetized with MCP">
  <defs>
    <clipPath id="mon-mcp-clip">
      <rect width="176" height="28" rx="6" fill="#fff"/>
    </clipPath>
  </defs>
  <g clip-path="url(#mon-mcp-clip)">
    <rect width="66" height="28" fill="#0f172a"/>
    <rect x="66" width="110" height="28" fill="#7c3aed"/>
    <rect width="176" height="28" fill="none" stroke="rgba(168, 85, 247, 0.4)" stroke-width="2"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11" font-weight="700">
    <text x="33" y="18" fill="#e2e8f0">⚡ MCP</text>
    <text x="121" y="18" fill="#ffffff">💳 Monetized</text>
  </g>
</svg>`;
}

export function generateFeaturedCardSvg(toolName = "Featured Open Source Project"): string {
  const safeName = escapeXml(toolName);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="92" viewBox="0 0 380 92" fill="none" role="img" aria-label="DevShelf Verified: ${safeName}">
  <defs>
    <linearGradient id="feat-card-bg" x1="0" y1="0" x2="380" y2="92" gradientUnits="userSpaceOnUse">
      <stop stop-color="#090d16"/>
      <stop offset="1" stop-color="#111827"/>
    </linearGradient>
    <linearGradient id="feat-card-border" x1="0" y1="0" x2="380" y2="92" gradientUnits="userSpaceOnUse">
      <stop stop-color="#a855f7" stop-opacity="0.8"/>
      <stop offset="1" stop-color="#3b82f6" stop-opacity="0.5"/>
    </linearGradient>
  </defs>
  <rect width="380" height="92" rx="14" fill="url(#feat-card-bg)"/>
  <rect x="0.5" y="0.5" width="379" height="91" rx="13.5" stroke="url(#feat-card-border)"/>
  <circle cx="46" cy="46" r="23" fill="#0f172a" stroke="#a855f7" stroke-width="1.5"/>
  <text x="46" y="53" font-size="20" text-anchor="middle">⭐</text>
  <g font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
    <text x="82" y="34" fill="#ffffff" font-size="14" font-weight="700">${safeName}</text>
    <text x="82" y="53" fill="#c084fc" font-size="11" font-weight="600">✓ Verified Free Tier • Zero-Paywall Index</text>
    <text x="82" y="73" fill="#64748b" font-family="monospace" font-size="10">devshelf.ritualdev.in</text>
  </g>
  <rect x="290" y="16" width="74" height="20" rx="10" fill="#581c87" stroke="#a855f7" stroke-width="1"/>
  <text x="327" y="30" fill="#f3e8ff" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="10" font-weight="700" text-anchor="middle">Featured</text>
</svg>`;
}

export function generateUptimeBadgeSvg(toolName = "DevShelf", uptimePercent?: string): string {
  const safeName = escapeXml(toolName);
  const safeUptime = uptimePercent ? escapeXml(uptimePercent) : undefined;
  const leftText = "DevShelf";
  const rightText = safeUptime ? `${safeUptime} Uptime | CI Verified` : "Active | CI Verified";
  const leftWidth = 76;
  const rightWidth = safeUptime ? 146 : 124;
  const totalWidth = leftWidth + rightWidth;
  const textX = leftWidth + rightWidth / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="24" viewBox="0 0 ${totalWidth} 24" role="img" aria-label="${safeName}: ${rightText}">
  <defs>
    <clipPath id="uptime-clip">
      <rect width="${totalWidth}" height="24" rx="5" fill="#fff"/>
    </clipPath>
    <linearGradient id="uptime-grad" x1="0" y1="0" x2="${totalWidth}" y2="24" gradientUnits="userSpaceOnUse">
      <stop stop-color="#059669"/>
      <stop offset="1" stop-color="#10b981"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#uptime-clip)">
    <rect width="${leftWidth}" height="24" fill="#0f172a"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="24" fill="url(#uptime-grad)"/>
    <rect width="${totalWidth}" height="24" fill="none" stroke="rgba(16, 185, 129, 0.4)" stroke-width="1.5"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11" font-weight="700">
    <text x="38" y="16" fill="#e2e8f0">📚 ${leftText}</text>
    <text x="${textX}" y="16" fill="#ffffff">🟢 ${rightText}</text>
  </g>
</svg>`;
}

export function generateVerifiedStatusBadgeSvg(toolName = "DevShelf"): string {
  const safeName = escapeXml(toolName);
  const leftWidth = 76;
  const rightWidth = 140;
  const totalWidth = leftWidth + rightWidth;
  const textX = leftWidth + rightWidth / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="24" viewBox="0 0 ${totalWidth} 24" role="img" aria-label="${safeName}: CI Verified Zero-Paywall">
  <defs>
    <clipPath id="verified-clip">
      <rect width="${totalWidth}" height="24" rx="5" fill="#fff"/>
    </clipPath>
    <linearGradient id="verified-grad" x1="0" y1="0" x2="${totalWidth}" y2="24" gradientUnits="userSpaceOnUse">
      <stop stop-color="#2563eb"/>
      <stop offset="1" stop-color="#06b6d4"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#verified-clip)">
    <rect width="${leftWidth}" height="24" fill="#0f172a"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="24" fill="url(#verified-grad)"/>
    <rect width="${totalWidth}" height="24" fill="none" stroke="rgba(6, 182, 212, 0.4)" stroke-width="1.5"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11" font-weight="700">
    <text x="38" y="16" fill="#e2e8f0">📚 DevShelf</text>
    <text x="${textX}" y="16" fill="#ffffff">🛡️ CI Verified Free</text>
  </g>
</svg>`;
}

export function generateTokenBadgeSvg(
  toolName = "DevShelf",
  tokens = 120,
  compactedTokens = 42,
): string {
  const safeName = escapeXml(toolName);
  const leftWidth = 76;
  const rightText = escapeXml(`~${tokens} (${compactedTokens} SkillPrism)`);
  const rightWidth = Math.max(122, rightText.length * 7 + 16);
  const totalWidth = leftWidth + rightWidth;
  const textX = leftWidth + rightWidth / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="24" viewBox="0 0 ${totalWidth} 24" role="img" aria-label="${safeName}: Context Footprint ${rightText} tokens">
  <defs>
    <clipPath id="tokens-clip">
      <rect width="${totalWidth}" height="24" rx="5" fill="#fff"/>
    </clipPath>
    <linearGradient id="tokens-grad" x1="0" y1="0" x2="${totalWidth}" y2="24" gradientUnits="userSpaceOnUse">
      <stop stop-color="#0891b2"/>
      <stop offset="1" stop-color="#06b6d4"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#tokens-clip)">
    <rect width="${leftWidth}" height="24" fill="#0f172a"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="24" fill="url(#tokens-grad)"/>
    <rect width="${totalWidth}" height="24" fill="none" stroke="rgba(6, 182, 212, 0.4)" stroke-width="1.5"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11" font-weight="700">
    <text x="38" y="16" fill="#e2e8f0">🪙 Tokens</text>
    <text x="${textX}" y="16" fill="#ffffff">${rightText}</text>
  </g>
</svg>`;
}

export function generateSandboxBadgeSvg(
  toolName = "DevShelf",
  sandboxScore = 9.0,
  sandboxTier = "Zero-Leak Verified",
): string {
  const safeName = escapeXml(toolName);
  const score = Number.isFinite(sandboxScore) ? Math.round(sandboxScore * 10) / 10 : 9.0;
  const tier = sandboxTier || "Safe-for-Agents";
  const isHeuristicOnly = tier === "DevShelf heuristic score";
  let leftLabel = "🔒 Sandbox";
  let leftWidth = 82;
  let startColor = "#0284c7";
  let endColor = "#0ea5e9";
  let borderColor = "rgba(14, 165, 233, 0.45)";
  if (isHeuristicOnly) {
    leftLabel = "📊 Score";
    leftWidth = 74;
    startColor = "#334155";
    endColor = "#475569";
    borderColor = "rgba(148, 163, 184, 0.45)";
  } else if (tier === "Zero-Leak Verified") {
    startColor = "#059669";
    endColor = "#10b981";
    borderColor = "rgba(16, 185, 129, 0.45)";
  } else if (tier === "Sandbox Caution") {
    startColor = "#d97706";
    endColor = "#f59e0b";
    borderColor = "rgba(245, 158, 11, 0.45)";
  }

  const rightText = escapeXml(
    isHeuristicOnly ? `${tier} (${score.toFixed(1)}/10)` : `${tier} ${score.toFixed(1)}`,
  );
  const ariaValue = isHeuristicOnly ? rightText : `${rightText}/10`;
  const rightWidth = isHeuristicOnly
    ? Math.max(128, Math.ceil(rightText.length * 6.8 + 20))
    : Math.max(128, rightText.length * 7 + 16);
  const totalWidth = leftWidth + rightWidth;
  const textX = leftWidth + rightWidth / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="24" viewBox="0 0 ${totalWidth} 24" role="img" aria-label="${safeName}: ${ariaValue}">
  <defs>
    <clipPath id="sandbox-clip">
      <rect width="${totalWidth}" height="24" rx="5" fill="#fff"/>
    </clipPath>
    <linearGradient id="sandbox-grad" x1="0" y1="0" x2="${totalWidth}" y2="24" gradientUnits="userSpaceOnUse">
      <stop stop-color="${startColor}"/>
      <stop offset="1" stop-color="${endColor}"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#sandbox-clip)">
    <rect width="${leftWidth}" height="24" fill="#0f172a"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="24" fill="url(#sandbox-grad)"/>
    <rect width="${totalWidth}" height="24" fill="none" stroke="${borderColor}" stroke-width="1.5"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif" font-size="11" font-weight="700">
    <text x="${leftWidth / 2}" y="16" fill="#e2e8f0">${leftLabel}</text>
    <text x="${textX}" y="16" fill="#ffffff">${rightText}</text>
  </g>
</svg>`;
}

export interface StackCardSpec {
  slug: string;
  presetKey?: string;
  title: string;
  subtitle: string;
  items: string[];
}

export const CURATED_DEVSHELF_STACK_CARDS: StackCardSpec[] = [
  {
    slug: "zero-cost-saas-starter",
    presetKey: "saas",
    title: "Zero-Cost Indie SaaS Stack",
    subtitle: "4 zero-paywall essentials • devshelf.ritualdev.in",
    items: ["Supabase", "Resend", "Clerk", "Vercel"],
  },
  {
    slug: "local-first-ai-agent-stack",
    presetKey: "ai",
    title: "Offline Local AI Agent Stack",
    subtitle: "4 local-first AI tools • devshelf.ritualdev.in",
    items: ["Ollama", "AgentShield", "SQLite MCP Server", "Playwright MCP Server"],
  },
  {
    slug: "full-stack-typescript-foss",
    presetKey: "fullstack",
    title: "Full-Stack TypeScript FOSS",
    subtitle: "4 open-source TS staples • devshelf.ritualdev.in",
    items: ["Hono", "Drizzle ORM", "Biome", "Vitest"],
  },
  {
    slug: "rust-systems-dev",
    presetKey: "rust",
    title: "Rust Systems Dev Stack",
    subtitle: "4 blazing-fast CLI tools • devshelf.ritualdev.in",
    items: ["uv", "just", "difftastic", "tokei"],
  },
];

export function generateStackCardSvg(options: {
  title?: string;
  items?: string[];
  subtitle?: string;
}): string {
  const rawTitle = (options.title || "My DevShelf Tech Stack").trim();
  const safeTitle = escapeXml(rawTitle.length > 44 ? `${rawTitle.slice(0, 42)}…` : rawTitle);
  const cleanedItems = (Array.isArray(options.items) ? options.items : [])
    .map((s) => String(s || "").trim())
    .filter(Boolean);
  const shown = cleanedItems.slice(0, 6);
  const extraCount = Math.max(0, cleanedItems.length - shown.length);

  const width = 560;
  const rows = Math.max(1, Math.ceil((shown.length + (extraCount > 0 ? 1 : 0)) / 2));
  const pillsStartY = 82;
  const rowH = 38;
  const height = 104 + rows * rowH;

  const defaultSubtitle =
    cleanedItems.length > 0
      ? `${cleanedItems.length} curated zero-paywall tools • devshelf.ritualdev.in`
      : "Zero-Paywall Open-Source Stack • devshelf.ritualdev.in";
  const safeSubtitle = escapeXml((options.subtitle || defaultSubtitle).slice(0, 72));

  const pillNodes: string[] = [];
  const totalSlots = shown.length + (extraCount > 0 ? 1 : 0);
  for (let i = 0; i < totalSlots; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 22 + col * 262;
    const y = pillsStartY + row * rowH;
    const isOverflow = i >= shown.length;
    const labelRaw = isOverflow ? `+${extraCount} more tools` : shown[i];
    const truncated = labelRaw.length > 28 ? `${labelRaw.slice(0, 26)}…` : labelRaw;
    const stroke = isOverflow ? "#22d3ee" : "rgba(148, 163, 184, 0.28)";
    const textFill = isOverflow ? "#22d3ee" : "#e2e8f0";
    const dotFill = isOverflow ? "#22d3ee" : "#a855f7";

    pillNodes.push(`
  <rect x="${x}" y="${y}" width="250" height="29" rx="8" fill="rgba(15, 23, 42, 0.85)" stroke="${stroke}" stroke-width="1"/>
  <circle cx="${x + 13}" cy="${y + 14.5}" r="3.5" fill="${dotFill}"/>
  <text x="${x + 24}" y="${y + 18.5}" fill="${textFill}" font-size="11.5" font-weight="600" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">${escapeXml(truncated)}</text>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="${safeTitle} — ${safeSubtitle}">
  <defs>
    <linearGradient id="ds-stack-bg" x1="0" y1="0" x2="${width}" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#070b14"/>
      <stop offset="100%" stop-color="#111827"/>
    </linearGradient>
    <linearGradient id="ds-stack-border" x1="0" y1="0" x2="${width}" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#a855f7" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="0.5"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" rx="16" fill="url(#ds-stack-bg)"/>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="15.25" stroke="url(#ds-stack-border)" stroke-width="1.5"/>
  <rect x="22" y="18" width="132" height="22" rx="11" fill="rgba(15, 23, 42, 0.9)" stroke="#a855f7" stroke-opacity="0.45"/>
  <text x="88" y="32.5" text-anchor="middle" fill="#c084fc" font-size="10.5" font-weight="700" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">📚 DevShelf Stack</text>
  <text x="${width - 22}" y="32.5" text-anchor="end" fill="#64748b" font-size="10" font-family="ui-monospace,monospace">devshelf.ritualdev.in/badges</text>
  <text x="22" y="59" fill="#f8fafc" font-size="16" font-weight="800" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">${safeTitle}</text>
  <text x="22" y="74" fill="#94a3b8" font-size="11" font-family="ui-monospace,monospace">${safeSubtitle}</text>
  ${pillNodes.join("")}
</svg>`;
}

export async function buildStaticBadges() {
  await fs.mkdir(BADGES_DIR, { recursive: true });
  await fs.mkdir(path.join(BADGES_DIR, "uptime"), { recursive: true });
  await fs.mkdir(path.join(BADGES_DIR, "verified"), { recursive: true });
  await fs.mkdir(path.join(BADGES_DIR, "tokens"), { recursive: true });
  await fs.mkdir(path.join(BADGES_DIR, "sandbox"), { recursive: true });
  const stacksDir = path.join(BADGES_DIR, "stacks");
  await fs.mkdir(stacksDir, { recursive: true });

  for (const preset of CURATED_DEVSHELF_STACK_CARDS) {
    const stackSvg = generateStackCardSvg(preset);
    await fs.writeFile(path.join(stacksDir, `${preset.slug}.svg`), stackSvg, "utf8");
    if (preset.presetKey) {
      await fs.writeFile(path.join(stacksDir, `${preset.presetKey}.svg`), stackSvg, "utf8");
    }
  }
  await fs.writeFile(
    path.join(stacksDir, "custom.svg"),
    generateStackCardSvg({
      title: "My DevShelf Zero-Paywall Stack",
      items: ["Supabase", "Hono", "Biome", "Ollama"],
      subtitle: "4 curated zero-paywall tools • devshelf.ritualdev.in",
    }),
    "utf8",
  );

  const tiers: Array<BadgeOptions["tier"]> = [
    "enterprise",
    "gold",
    "silver",
    "bronze",
    "supporter",
  ];
  for (const t of tiers) {
    const pill = generatePillBadgeSvg({ tier: t });
    const card = generateCardBadgeSvg({ tier: t });
    await fs.writeFile(path.join(BADGES_DIR, `${t}.svg`), pill, "utf8");
    await fs.writeFile(path.join(BADGES_DIR, `${t}-card.svg`), card, "utf8");
  }

  // Directory repository badges (for tools, libraries, and READMEs)
  await fs.writeFile(
    path.join(BADGES_DIR, "featured.svg"),
    generateDirectoryBadgeSvg("featured"),
    "utf8",
  );
  await fs.writeFile(
    path.join(BADGES_DIR, "verified-free.svg"),
    generateDirectoryBadgeSvg("verified-free"),
    "utf8",
  );
  await fs.writeFile(
    path.join(BADGES_DIR, "zero-paywall.svg"),
    generateDirectoryBadgeSvg("zero-paywall"),
    "utf8",
  );
  await fs.writeFile(
    path.join(BADGES_DIR, "free-alternative.svg"),
    generateDirectoryBadgeSvg("free-alternative"),
    "utf8",
  );
  await fs.writeFile(path.join(BADGES_DIR, "featured-card.svg"), generateFeaturedCardSvg(), "utf8");

  // Viral distribution loop badges
  await fs.writeFile(
    path.join(BADGES_DIR, "secured-by-agentshield.svg"),
    generateSecuredByAgentShieldSvg(),
    "utf8",
  );
  await fs.writeFile(
    path.join(BADGES_DIR, "monetized-with-mcp.svg"),
    generateMonetizedWithMcpSvg(),
    "utf8",
  );

  // Public Uptime & Verification Badges
  const defaultUptime = generateUptimeBadgeSvg();
  const defaultVerified = generateVerifiedStatusBadgeSvg();
  await fs.writeFile(path.join(BADGES_DIR, "uptime.svg"), defaultUptime, "utf8");
  await fs.writeFile(path.join(BADGES_DIR, "uptime-verified.svg"), defaultUptime, "utf8");
  await fs.writeFile(path.join(BADGES_DIR, "ci-verified.svg"), defaultVerified, "utf8");
  await fs.writeFile(
    path.join(BADGES_DIR, "tokens.svg"),
    generateTokenBadgeSvg("DevShelf", 140, 49),
    "utf8",
  );
  await fs.writeFile(
    path.join(BADGES_DIR, "sandbox.svg"),
    generateSandboxBadgeSvg("DevShelf", 9.6, "Zero-Leak Verified"),
    "utf8",
  );

  // Generate per-tool badges for items in shelf
  try {
    const shelfPath = path.join(ROOT_DIR, "shelf");
    const shelfFiles = await fs.readdir(shelfPath);
    for (const sFile of shelfFiles) {
      if (!sFile.endsWith(".json")) continue;
      const raw = await fs.readFile(path.join(shelfPath, sFile), "utf8");
      const items = JSON.parse(raw.replace(/^\uFEFF/, ""));
      if (Array.isArray(items)) {
        for (const item of items) {
          if (!item.name) continue;
          const slug = toBadgeSlug(item.name);
          if (slug) {
            const measuredUptime = typeof item.uptime === "string" ? item.uptime : undefined;
            const metrics = computeToolAgentMetrics(item);
            await fs.writeFile(
              path.join(BADGES_DIR, "uptime", `${slug}.svg`),
              generateUptimeBadgeSvg(item.name, measuredUptime),
              "utf8",
            );
            await fs.writeFile(
              path.join(BADGES_DIR, "verified", `${slug}.svg`),
              generateVerifiedStatusBadgeSvg(item.name),
              "utf8",
            );
            await fs.writeFile(
              path.join(BADGES_DIR, "tokens", `${slug}.svg`),
              generateTokenBadgeSvg(item.name, metrics.tokenFootprint, metrics.compactedTokens),
              "utf8",
            );
            await fs.writeFile(
              path.join(BADGES_DIR, "sandbox", `${slug}.svg`),
              generateSandboxBadgeSvg(item.name, metrics.sandboxScore, metrics.sandboxTier),
              "utf8",
            );
          }
        }
      }
    }
  } catch (err) {
    console.warn("Could not generate per-tool badges:", err);
  }

  // Default badges
  const defaultPill = generatePillBadgeSvg({ tier: "bronze" });
  const defaultCard = generateCardBadgeSvg({ tier: "gold", name: "DevShelf Verified Backer" });
  await fs.writeFile(path.join(BADGES_DIR, "default.svg"), defaultPill, "utf8");
  await fs.writeFile(path.join(BADGES_DIR, "verified.svg"), defaultCard, "utf8");
  await fs.writeFile(
    path.join(BADGES_DIR, "secured-by-agentshield.svg"),
    generateSecuredByAgentShieldSvg(),
    "utf8",
  );
  await fs.writeFile(
    path.join(BADGES_DIR, "monetized-with-mcp.svg"),
    generateMonetizedWithMcpSvg(),
    "utf8",
  );

  // Load canonical patrons ledger from data/sponsors.json
  const sponsorsDataPath = path.join(ROOT_DIR, "data", "sponsors.json");
  const apiSponsorsPath = path.join(ROOT_DIR, "site", "api", "v1", "sponsors.json");

  let patronsList: Array<{
    handle?: string;
    name: string;
    tier: BadgeOptions["tier"];
    github?: string;
  }> = [];

  try {
    const raw = await fs.readFile(sponsorsDataPath, "utf8");
    const parsed = JSON.parse(raw);
    await fs.writeFile(apiSponsorsPath, JSON.stringify(parsed, null, 2), "utf8");
    const apiTelemetryPath = path.join(ROOT_DIR, "site", "api", "v1", "sponsor-telemetry.json");
    if (parsed.telemetry) {
      await fs.writeFile(
        apiTelemetryPath,
        JSON.stringify(
          {
            serverName: "devshelf-mcp",
            telemetry: parsed.telemetry,
            packages: parsed.sponsorPackages,
            checkoutUrl: "https://devshelf.ritualdev.in/sponsors.html#mcp-sponsors",
          },
          null,
          2,
        ),
        "utf8",
      );
    }
    if (Array.isArray(parsed.patrons)) {
      patronsList = parsed.patrons.map((p: any) => ({
        handle: (p.github || p.name || "patron").toLowerCase().replace(/[^a-z0-9_-]/g, ""),
        name: p.name,
        tier: p.tier,
        github: p.github,
      }));
    }
  } catch (err) {
    console.warn("Could not read data/sponsors.json, using defaults:", err);
  }

  // Badges for verified sponsors & patrons
  const samplePatrons = [...patronsList];

  const processedHandles = new Set<string>();
  for (const p of samplePatrons) {
    if (!p.handle || processedHandles.has(p.handle)) continue;
    processedHandles.add(p.handle);
    const pill = generatePillBadgeSvg(p);
    const card = generateCardBadgeSvg(p);
    await fs.writeFile(path.join(BADGES_DIR, `${p.handle}.svg`), pill, "utf8");
    await fs.writeFile(path.join(BADGES_DIR, `${p.handle}-card.svg`), card, "utf8");
  }

  console.log(
    "🎖️ [DevShelf Badge Engine] Generated static SVG badges and site/api/v1/sponsors.json",
  );
}

// Auto-run if executed directly
if (process.argv[1]?.endsWith("generate-badges.ts")) {
  buildStaticBadges().catch((err) => {
    console.error("Badge generation error:", err);
    process.exit(1);
  });
}
