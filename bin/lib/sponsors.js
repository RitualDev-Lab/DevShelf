import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Honest empty state: no patrons yet. Real patrons are recorded in
// data/sponsors.json when sponsorships actually arrive (Phase 1 cleanup:
// removed placeholder seed patrons that claimed $600 in contributions).
const DEFAULT_SPONSORS_DATA = {
  version: "1.0.0",
  updatedAt: "2026-12-12T00:00:00.000Z",
  stats: {
    totalPatrons: 0,
    totalContributedUSD: 0,
    totalContributedINR: 0,
    goldCount: 0,
    silverCount: 0,
    bronzeCount: 0,
  },
  patrons: [],
};

let cachedSponsors = null;

/**
 * Load DevShelf Sponsors Ledger with 3-tier fallback strategy:
 * 1. Local data/sponsors.json or site/api/v1/sponsors.json
 * 2. Remote CDN (https://devshelf.ritualdev.in/api/v1/sponsors.json)
 * 3. Inlined empty default (no patrons yet)
 *
 * @param {{ forceReload?: boolean }} [options]
 * @returns {Promise<{ version: string, updatedAt: string, stats: Record<string, number>, patrons: Array<any> }>}
 */
export async function loadSponsors(options = {}) {
  if (cachedSponsors && !options.forceReload) {
    return cachedSponsors;
  }

  // Tier 1: Local file system
  const localCandidates = [
    path.join(__dirname, "..", "..", "data", "sponsors.json"),
    path.join(__dirname, "..", "..", "site", "api", "v1", "sponsors.json"),
  ];

  for (const candidate of localCandidates) {
    if (fs.existsSync(candidate)) {
      try {
        const raw = fs.readFileSync(candidate, "utf8");
        cachedSponsors = JSON.parse(raw);
        return cachedSponsors;
      } catch {
        // Continue to next candidate
      }
    }
  }

  // Tier 2: Remote endpoint
  try {
    const res = await fetch("https://devshelf.ritualdev.in/api/v1/sponsors.json", {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      cachedSponsors = await res.json();
      return cachedSponsors;
    }
  } catch {
    // Remote fetch failed, fall through to tier 3
  }

  // Tier 3: Inlined empty default
  cachedSponsors = DEFAULT_SPONSORS_DATA;
  return cachedSponsors;
}
