import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeSlug } from "./analytics.js";
import type { DevShelfStateStore } from "./state-store.js";

export interface TrialSpotlightRecord {
  name: string;
  slug: string;
  shelfFile: string;
  startedAt: string;
  expiresAt: string;
  days: number;
  status: "active" | "expired" | "upgraded";
}

export const TRIAL_SPOTLIGHT_LABEL = "Free 14-Day Spotlight";

export const DODO_DEVSHELF_URLS = {
  starter9: "https://checkout.dodopayments.com/buy/pdt_0NpjONGugY5QkrFDUaPva",
  spotlight19Monthly: "https://checkout.dodopayments.com/buy/pdt_0NpjONLXnMYR9e2SUlYJt",
  partner99Yearly: "https://checkout.dodopayments.com/buy/pdt_0NrFSmrXT8zU2u5BKGJ7y",
};

export async function grantFreeTrialSpotlight(options: {
  name: string;
  days?: number;
  rootDir?: string;
  dryRun?: boolean;
  stateStore?: DevShelfStateStore;
  nowMs?: number;
}): Promise<{ granted: boolean; record?: TrialSpotlightRecord; reason?: string }> {
  const rootDir =
    options.rootDir || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const shelfDir = path.join(rootDir, "shelf");
  const days = Math.max(1, Math.floor(options.days ?? 14));
  const nowMs = options.nowMs ?? Date.now();
  const targetName = options.name.trim().toLowerCase();
  const slug = sanitizeSlug(options.name);

  const files = (await fs.readdir(shelfDir)).filter((f) => f.endsWith(".json"));
  let matchedFile = "";
  let matchedIdx = -1;
  let matchedList: Record<string, unknown>[] = [];

  for (const file of files) {
    const raw = await fs.readFile(path.join(shelfDir, file), "utf8");
    const arr = JSON.parse(raw) as Record<string, unknown>[];
    const idx = arr.findIndex(
      (item) =>
        String(item.name || "")
          .trim()
          .toLowerCase() === targetName || sanitizeSlug(item.name) === slug,
    );
    if (idx !== -1) {
      matchedFile = file;
      matchedIdx = idx;
      matchedList = arr;
      break;
    }
  }

  if (matchedIdx === -1) {
    return { granted: false, reason: `Tool "${options.name}" not found in shelf/*.json` };
  }

  const startedAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + days * 86_400_000).toISOString();
  const record: TrialSpotlightRecord = {
    name: String(matchedList[matchedIdx].name),
    slug: sanitizeSlug(matchedList[matchedIdx].name),
    shelfFile: matchedFile,
    startedAt,
    expiresAt,
    days,
    status: "active",
  };

  if (!options.dryRun) {
    matchedList[matchedIdx].featured = true;
    matchedList[matchedIdx].sponsorTier = TRIAL_SPOTLIGHT_LABEL;
    await fs.writeFile(
      path.join(shelfDir, matchedFile),
      `${JSON.stringify(matchedList, null, 2)}\n`,
      "utf8",
    );

    if (options.stateStore) {
      const trials = await options.stateStore.getJson<TrialSpotlightRecord[]>(
        "trial_spotlights",
        [],
      );
      const filtered = trials.filter((t) => t.slug !== record.slug);
      filtered.push(record);
      await options.stateStore.setJson("trial_spotlights", filtered);
    }
  }

  return { granted: true, record };
}

export async function expireStaleTrialSpotlights(options: {
  rootDir?: string;
  dryRun?: boolean;
  stateStore?: DevShelfStateStore;
  nowMs?: number;
}): Promise<{ expiredCount: number; expiredNames: string[] }> {
  const rootDir =
    options.rootDir || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const shelfDir = path.join(rootDir, "shelf");
  const nowMs = options.nowMs ?? Date.now();
  if (!options.stateStore) return { expiredCount: 0, expiredNames: [] };

  const trials = await options.stateStore.getJson<TrialSpotlightRecord[]>("trial_spotlights", []);
  const expiredNames: string[] = [];

  for (const trial of trials) {
    if (trial.status !== "active") continue;
    if (Date.parse(trial.expiresAt) > nowMs) continue;

    const filePath = path.join(shelfDir, trial.shelfFile);
    try {
      const arr = JSON.parse(await fs.readFile(filePath, "utf8")) as Record<string, unknown>[];
      const idx = arr.findIndex((item) => sanitizeSlug(item.name) === trial.slug);
      if (idx !== -1 && arr[idx].sponsorTier === TRIAL_SPOTLIGHT_LABEL) {
        if (!options.dryRun) {
          arr[idx].featured = false;
          arr[idx].sponsorTier = undefined;
          await fs.writeFile(filePath, `${JSON.stringify(arr, null, 2)}\n`, "utf8");
        }
      }
      trial.status = "expired";
      expiredNames.push(trial.name);
    } catch {
      // ignore missing file
    }
  }

  if (!options.dryRun && expiredNames.length > 0) {
    await options.stateStore.setJson("trial_spotlights", trials);
  }
  return { expiredCount: expiredNames.length, expiredNames };
}

export function buildFounderOutreachPitch(input: {
  name: string;
  slug?: string;
  outboundClicks: number;
  installCopies?: number;
  affiliateClicks?: number;
  pageviews?: number;
  contributorHandle?: string;
}): {
  subject: string;
  message: string;
  spotlightCheckoutUrl: string;
  partnerAnnualCheckoutUrl: string;
  starterCheckoutUrl: string;
} {
  const slug = input.slug || sanitizeSlug(input.name);
  const installs = input.installCopies ?? 0;
  const views = input.pageviews ?? 0;
  const greeting = input.contributorHandle
    ? `Hi @${input.contributorHandle.replace(/^@/, "")},`
    : "Hi team,";

  const qSpotlight = new URLSearchParams({
    quantity: "1",
    amount: "19",
    currency: "USD",
    metadata_tier: "spotlight_19",
    metadata_toolName: input.name,
    metadata_toolSlug: slug,
    redirect_url: `https://devshelf.ritualdev.in/sponsors.html?success=true&tier=spotlight&tool=${slug}`,
  });

  const qPartner = new URLSearchParams({
    quantity: "1",
    amount: "99",
    currency: "USD",
    metadata_tier: "partner_annual_99",
    metadata_toolName: input.name,
    metadata_toolSlug: slug,
    redirect_url: `https://devshelf.ritualdev.in/sponsors.html?success=true&tier=partner&tool=${slug}`,
  });

  const qStarter = new URLSearchParams({
    quantity: "1",
    amount: "9",
    currency: "USD",
    metadata_tier: "starter_9",
    metadata_toolName: input.name,
    metadata_toolSlug: slug,
    redirect_url: `https://devshelf.ritualdev.in/sponsors.html?success=true&tier=starter&tool=${slug}`,
  });

  const spotlightCheckoutUrl = `${DODO_DEVSHELF_URLS.spotlight19Monthly}?${qSpotlight.toString()}`;
  const partnerAnnualCheckoutUrl = `${DODO_DEVSHELF_URLS.partner99Yearly}?${qPartner.toString()}`;
  const starterCheckoutUrl = `${DODO_DEVSHELF_URLS.starter9}?${qStarter.toString()}`;

  const subject = `${input.name} on DevShelf: ${input.outboundClicks} outbound clicks (${installs} installs)`;
  const message = [
    greeting,
    "",
    `Your DevShelf listing for **${input.name}** drove **${input.outboundClicks} clicks** / **${installs} installs** (${views} pageviews) during your 14-day Free Spotlight.`,
    "",
    "Want to lock in the **Spotlight ($19/mo)** or **Verified Partner ($99/yr)** slot?",
    `- Spotlight ($19/mo): ${spotlightCheckoutUrl}`,
    `- Verified Partner ($99/yr): ${partnerAnnualCheckoutUrl}`,
    `- Permanent Starter Badge ($9 one-time): ${starterCheckoutUrl}`,
  ].join("\n");

  return {
    subject,
    message,
    spotlightCheckoutUrl,
    partnerAnnualCheckoutUrl,
    starterCheckoutUrl,
  };
}
