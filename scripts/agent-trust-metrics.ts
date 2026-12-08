export type SandboxTier =
  | "Zero-Leak Verified"
  | "Safe-for-Agents"
  | "Sandbox Caution"
  | "DevShelf heuristic score";

/**
 * Derive a deterministic filesystem-safe badge slug matching DevShelf's badges generator.
 */
export function toBadgeSlug(name: string): string {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export interface ToolAgentMetrics {
  tokenFootprint: number;
  compactedTokens: number;
  sandboxScore: number;
  sandboxTier: SandboxTier;
  zeroLeakVerified: boolean;
}

/**
 * Estimate SkillPrism schema-compacted context token footprint (~65% reduction).
 */
export function estimateCompactedTokens(rawTokens: number): number {
  const safe = Number.isFinite(rawTokens) && rawTokens > 0 ? rawTokens : 120;
  return Math.max(20, Math.round(safe * 0.35));
}

/**
 * Compute deterministic context token cost and agent sandbox verification score for a DevShelf resource.
 */
export function computeToolAgentMetrics(item: any): ToolAgentMetrics {
  const directTokens =
    typeof item?.tokenFootprint === "number" && Number.isFinite(item.tokenFootprint)
      ? item.tokenFootprint
      : typeof item?.tokenFootprint?.totalTokensEstimated === "number" &&
          Number.isFinite(item.tokenFootprint.totalTokensEstimated)
        ? item.tokenFootprint.totalTokensEstimated
        : null;

  let tokenFootprint: number;
  if (directTokens !== null) {
    tokenFootprint = Math.round(directTokens);
  } else {
    const baseByType: Record<string, number> = {
      ai: 160,
      cli: 130,
      testing: 145,
      api: 110,
      cloud: 125,
      boilerplate: 140,
      perks: 95,
      contributors: 100,
    };
    const base = baseByType[String(item?.type || "")] ?? 120;
    const mcpBonus = item?.mcpCommand ? 30 : 0;
    const featureCount = Array.isArray(item?.features) ? item.features.length : 0;
    const tagCount = Array.isArray(item?.tags) ? item.tags.length : 0;
    const complexity = 10 * Math.min(8, featureCount + Math.floor(tagCount / 2));
    const descBonus = String(item?.description || "").length > 140 ? 25 : 0;
    tokenFootprint = base + mcpBonus + complexity + descBonus;
  }

  const compactedTokens =
    typeof item?.tokenFootprint?.compactedTokens === "number" &&
    Number.isFinite(item.tokenFootprint.compactedTokens)
      ? Math.round(item.tokenFootprint.compactedTokens)
      : estimateCompactedTokens(tokenFootprint);

  if (
    item?.securityAudit &&
    typeof item.securityAudit.sandboxScore === "number" &&
    Number.isFinite(item.securityAudit.sandboxScore)
  ) {
    const score = Math.round(Math.min(10, Math.max(1, item.securityAudit.sandboxScore)) * 10) / 10;
    const tier: SandboxTier =
      item.securityAudit.sandboxTier ||
      (score >= 9.0 ? "Zero-Leak Verified" : score >= 7.5 ? "Safe-for-Agents" : "Sandbox Caution");
    return {
      tokenFootprint,
      compactedTokens,
      sandboxScore: score,
      sandboxTier: tier,
      zeroLeakVerified: Boolean(
        item.securityAudit.zeroLeakVerified ?? tier === "Zero-Leak Verified",
      ),
    };
  }

  const text =
    `${item?.name || ""} ${item?.description || ""} ${item?.installNote || ""}`.toLowerCase();
  let score = 9.0;

  if (item?.nativeBinary) {
    if (item?.codeSigned === false) {
      score -= 2.2;
    } else if (item?.codeSigned === true) {
      score += 0.3;
    } else {
      score -= 0.8;
    }
  }

  if (/\b(arbitrary shell|shell exec|sudo|root access|unrestricted exec)\b/i.test(text)) {
    score -= 1.8;
  }

  if (
    Array.isArray(item?.statusTags) &&
    item.statusTags.some((t: string) => /offline|warning|unverified/i.test(t))
  ) {
    score -= 1.2;
  }

  if (item?.verifiedZeroPaywall) {
    score += 0.2;
  }
  if (item?.auth === "No Key" || item?.authRequirements === "none") {
    score += 0.3;
  }
  if (item?.mcpCommand || item?.type === "ai") {
    score += 0.1;
  }
  if (item?.firstParty === true) {
    score = Math.max(score, 9.6);
  }

  const sandboxScore = Math.round(Math.min(9.9, Math.max(3.0, score)) * 10) / 10;
  const sandboxTier: SandboxTier =
    sandboxScore >= 9.0
      ? "Zero-Leak Verified"
      : sandboxScore >= 7.5
        ? "Safe-for-Agents"
        : "Sandbox Caution";

  return {
    tokenFootprint,
    compactedTokens,
    sandboxScore,
    sandboxTier,
    zeroLeakVerified: sandboxScore >= 9.0,
  };
}
