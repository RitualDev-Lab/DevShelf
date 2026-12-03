/**
 * DevShelf CLI `submit` option parser and schema-valid catalog entry builder.
 */

export const SUBMIT_VALUE_FLAGS = [
  "--name",
  "--url",
  "--repo",
  "-c",
  "--category",
  "--subcategory",
  "--desc",
  "--description",
  "--free-tier",
  "--language",
  "--license",
  "--auth",
  "--rate-limit",
  "--platform",
  "--deploy-url",
  "--perk-value",
  "--eligibility",
  "--seeking",
  "--good-first-issues",
];

const SHELF_TARGETS = [
  {
    shelfFile: "ai-tools.json",
    schemaType: "tool",
    defaultCategory: "AI Agents & Tools",
    aliases: ["ai-tools", "ai-tools.json", "ai"],
  },
  {
    shelfFile: "cli-tools.json",
    schemaType: "tool",
    defaultCategory: "Developer Utilities",
    aliases: ["cli-tools", "cli-tools.json", "cli"],
  },
  {
    shelfFile: "testing-qa.json",
    schemaType: "tool",
    defaultCategory: "Testing & QA",
    aliases: ["testing-qa", "testing-qa.json", "testing", "qa"],
  },
  {
    shelfFile: "apis.json",
    schemaType: "api",
    defaultCategory: "Developer APIs",
    aliases: ["apis", "apis.json", "api"],
  },
  {
    shelfFile: "free-cloud.json",
    schemaType: "free-cloud",
    defaultCategory: "Cloud Hosting & PaaS",
    aliases: ["free-cloud", "free-cloud.json", "cloud", "database", "databases"],
  },
  {
    shelfFile: "perks.json",
    schemaType: "perk",
    defaultCategory: "Developer Tools & Perks",
    aliases: ["perks", "perks.json", "perk"],
  },
  {
    shelfFile: "boilerplates.json",
    schemaType: "boilerplate",
    defaultCategory: "Full-Stack Web Starter",
    aliases: ["boilerplates", "boilerplates.json", "boilerplate"],
  },
  {
    shelfFile: "contributors-wanted.json",
    schemaType: "contributor",
    defaultCategory: "Developer Utilities & CLI",
    aliases: ["contributors-wanted", "contributors-wanted.json", "contributors", "contributor"],
  },
];

const ALLOWED_API_AUTH = new Set(["No Key", "Free Key", "API Key", "OAuth"]);

/**
 * Extract a CLI flag value from raw argv (supports `--flag value`, `--flag=value`, and aliases).
 * @param {string[]} args
 * @param {string} flag
 * @param {string} [alias]
 * @returns {string | null}
 */
export function getCliOption(args, flag, alias) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === flag || (alias && arg === alias)) {
      return i + 1 < args.length && !args[i + 1].startsWith("-") ? args[i + 1] : "";
    }
    if (arg.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1);
    }
    if (alias && arg.startsWith(`${alias}=`)) {
      return arg.slice(alias.length + 1);
    }
  }
  return null;
}

/**
 * Parse `devshelf submit` options from raw CLI arguments.
 * @param {string[]} args
 */
export function parseSubmitOptions(args) {
  return {
    name: getCliOption(args, "--name") || "",
    url: getCliOption(args, "--url") || "",
    repo: getCliOption(args, "--repo") || "",
    category: getCliOption(args, "--category", "-c") || "ai-tools",
    subcategory: getCliOption(args, "--subcategory") || "",
    description: getCliOption(args, "--desc", "--description") || "",
    freeTier: getCliOption(args, "--free-tier") || "",
    language: getCliOption(args, "--language") || "",
    license: getCliOption(args, "--license") || "",
    auth: getCliOption(args, "--auth") || "",
    rateLimit: getCliOption(args, "--rate-limit") || "",
    platform: getCliOption(args, "--platform") || "",
    deployUrl: getCliOption(args, "--deploy-url") || "",
    perkValue: getCliOption(args, "--perk-value") || "",
    eligibility: getCliOption(args, "--eligibility") || "",
    seeking: getCliOption(args, "--seeking") || "",
    goodFirstIssues: getCliOption(args, "--good-first-issues") || "",
  };
}

/**
 * Resolve a `--category` input to its canonical shelf file and schema metadata.
 * @param {string} categoryInput
 */
export function resolveShelfTarget(categoryInput) {
  const normalized = String(categoryInput || "ai-tools")
    .trim()
    .toLowerCase();
  const match = SHELF_TARGETS.find((target) => target.aliases.includes(normalized));
  if (!match) {
    const validNames = SHELF_TARGETS.map((t) => t.shelfFile.replace(/\.json$/, "")).join(", ");
    throw new Error(`Unknown category "${categoryInput}". Valid categories: ${validNames}`);
  }
  return match;
}

function assertValidHttpUrl(rawUrl, fieldName) {
  const trimmed = String(rawUrl || "").trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid ${fieldName}: "${trimmed}". Must be a valid http(s) URL.`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `Invalid ${fieldName} scheme "${parsed.protocol}". Only http: and https: URLs are allowed.`,
    );
  }
  return trimmed;
}

/**
 * Build a schema-valid catalog entry matching `schemas/*.schema.json` for the target shelf.
 * @param {ReturnType<typeof parseSubmitOptions>} options
 * @returns {{ shelfFile: string, schemaType: string, entry: Record<string, unknown> }}
 */
export function buildSubmissionEntry(options) {
  const name = String(options.name || "").trim();
  if (name.length < 2) {
    throw new Error("Tool name must be at least 2 characters.");
  }

  const target = resolveShelfTarget(options.category);
  const subcategory = String(options.subcategory || "").trim() || target.defaultCategory;
  const description = String(options.description || "").trim();
  const freeTier = String(options.freeTier || "").trim();

  const rawPrimaryUrl = String(options.url || options.repo || "").trim();
  const primaryUrl = assertValidHttpUrl(rawPrimaryUrl, "url");

  if (description.length > 300) {
    throw new Error(`Description must be 300 characters or fewer (got ${description.length}).`);
  }

  if (target.schemaType === "tool") {
    if (description.length < 10) {
      throw new Error("Description must be at least 10 characters.");
    }
    const repoUrl = options.repo ? assertValidHttpUrl(options.repo, "repo") : primaryUrl;
    return {
      shelfFile: target.shelfFile,
      schemaType: target.schemaType,
      entry: {
        name,
        repo: repoUrl,
        category: subcategory,
        description,
        language: String(options.language || "").trim() || "TypeScript",
        license: String(options.license || "").trim() || "MIT",
        ...(freeTier ? { freeTierLimits: freeTier } : {}),
      },
    };
  }

  if (target.schemaType === "api") {
    if (description.length < 10) {
      throw new Error("Description must be at least 10 characters.");
    }
    const requestedAuth = String(options.auth || "").trim();
    const auth = ALLOWED_API_AUTH.has(requestedAuth) ? requestedAuth : "No Key";
    return {
      shelfFile: target.shelfFile,
      schemaType: target.schemaType,
      entry: {
        name,
        url: primaryUrl,
        category: subcategory,
        description,
        auth,
        rateLimit: String(options.rateLimit || "").trim() || freeTier || "Unlimited",
        https: primaryUrl.startsWith("https://"),
      },
    };
  }

  if (target.schemaType === "free-cloud") {
    if (description.length < 10) {
      throw new Error("Description must be at least 10 characters.");
    }
    const normalizedFreeTier =
      freeTier.length >= 5 ? freeTier : freeTier ? `${freeTier} tier` : "Free developer tier";
    return {
      shelfFile: target.shelfFile,
      schemaType: target.schemaType,
      entry: {
        name,
        url: primaryUrl,
        category: subcategory,
        description,
        freeTier: normalizedFreeTier,
      },
    };
  }

  if (target.schemaType === "perk") {
    const rawPerkValue =
      String(options.perkValue || "").trim() || freeTier || "Free developer tier";
    const perkValue = rawPerkValue.length >= 3 ? rawPerkValue : `${rawPerkValue} perk`;
    const rawEligibility = String(options.eligibility || "").trim() || "Open to all developers";
    const eligibility = rawEligibility.length >= 5 ? rawEligibility : "Open to all developers";
    return {
      shelfFile: target.shelfFile,
      schemaType: target.schemaType,
      entry: {
        name,
        url: primaryUrl,
        category: subcategory,
        ...(description ? { description } : {}),
        perkValue,
        eligibility,
      },
    };
  }

  if (target.schemaType === "boilerplate") {
    const repoUrl = options.repo ? assertValidHttpUrl(options.repo, "repo") : primaryUrl;
    const deployUrl = options.deployUrl
      ? assertValidHttpUrl(options.deployUrl, "deployUrl")
      : primaryUrl;
    return {
      shelfFile: target.shelfFile,
      schemaType: target.schemaType,
      entry: {
        name,
        repo: repoUrl,
        category: subcategory,
        ...(description ? { description } : {}),
        platform: String(options.platform || "").trim() || "Vercel / Self-Hosted",
        deployUrl,
        freeTierCost: freeTier || "100% Free",
      },
    };
  }

  // contributor
  if (description.length < 10) {
    throw new Error("Description must be at least 10 characters.");
  }
  const repoUrl = options.repo ? assertValidHttpUrl(options.repo, "repo") : primaryUrl;
  let isGitHubRepo = false;
  try {
    isGitHubRepo = new URL(repoUrl).hostname === "github.com";
  } catch {
    isGitHubRepo = false;
  }
  const defaultIssuesUrl = isGitHubRepo ? `${repoUrl.replace(/\/+$/, "")}/issues` : repoUrl;
  const goodFirstIssues = options.goodFirstIssues
    ? assertValidHttpUrl(options.goodFirstIssues, "goodFirstIssues")
    : defaultIssuesUrl;
  return {
    shelfFile: target.shelfFile,
    schemaType: target.schemaType,
    entry: {
      name,
      repo: repoUrl,
      category: subcategory,
      description,
      seeking:
        String(options.seeking || "").trim() ||
        "Bug fixes, documentation, and feature contributions",
      goodFirstIssues,
      language: String(options.language || "").trim() || "TypeScript",
    },
  };
}
