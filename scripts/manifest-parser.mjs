import fs from "node:fs";
import path from "node:path";

export const SHELF_TYPE_MAP = {
  ai: { shelfFile: "ai-tools.json", section: "AI & Agents" },
  cli: { shelfFile: "cli-tools.json", section: "CLI & Terminal" },
  testing: { shelfFile: "testing-qa.json", section: "Testing & QA" },
  api: { shelfFile: "apis.json", section: "Free Public APIs" },
  cloud: { shelfFile: "free-cloud.json", section: "Free Cloud & Hosting" },
  perks: { shelfFile: "perks.json", section: "Developer Perks" },
  boilerplate: { shelfFile: "boilerplates.json", section: "Starter Boilerplates" },
  contributors: { shelfFile: "contributors-wanted.json", section: "Contributors Wanted" },
};

function stripQuotes(val) {
  const s = String(val || "").trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function parseScalar(raw) {
  const s = stripQuotes(raw);
  if (s === "true") return true;
  if (s === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s.startsWith("[") && s.endsWith("]")) {
    return s
      .slice(1, -1)
      .split(",")
      .map((x) => stripQuotes(x))
      .filter(Boolean);
  }
  return s;
}

/**
 * Lightweight zero-dependency YAML subset parser for `.devshelf.yml` manifests.
 */
export function parseDevShelfManifestYaml(yamlText) {
  const result = {};
  const lines = String(yamlText || "").split(/\r?\n/);
  let activeArrayKey = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (activeArrayKey && trimmed.startsWith("- ")) {
      result[activeArrayKey].push(stripQuotes(trimmed.slice(2)));
      continue;
    }
    activeArrayKey = null;

    const kvMatch = rawLine.match(/^\s*([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (!kvMatch) continue;
    const key = kvMatch[1].trim();
    const rest = kvMatch[2].trim();
    if (!rest) {
      result[key] = [];
      activeArrayKey = key;
    } else {
      result[key] = parseScalar(rest);
    }
  }
  return result;
}

function isSafeHttpUrl(url) {
  if (typeof url !== "string" || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validateDevShelfManifest(manifest) {
  const errors = [];
  const name = typeof manifest.name === "string" ? manifest.name.trim() : "";
  const description = typeof manifest.description === "string" ? manifest.description.trim() : "";
  const url = typeof manifest.url === "string" ? manifest.url.trim() : "";
  const repo =
    typeof manifest.repo === "string"
      ? manifest.repo.trim()
      : typeof manifest.repository === "string"
        ? manifest.repository.trim()
        : "";
  const targetUrl = url || repo;
  const type = typeof manifest.type === "string" ? manifest.type.trim().toLowerCase() : "cli";
  const category = typeof manifest.category === "string" ? manifest.category.trim() : "";
  const freeTier = typeof manifest.freeTier === "string" ? manifest.freeTier.trim() : "";
  const rateLimit = typeof manifest.rateLimit === "string" ? manifest.rateLimit.trim() : "";

  if (!name || name.length < 2 || name.length > 140) {
    errors.push('Field "name" is required (2-140 chars).');
  }
  if (!description || description.length < 10 || description.length > 1000) {
    errors.push('Field "description" is required (10-1000 chars).');
  }
  if (!isSafeHttpUrl(targetUrl)) {
    errors.push('Field "url" or "repo" must be a valid http:// or https:// URL.');
  }
  if (repo && !isSafeHttpUrl(repo)) {
    errors.push('Optional "repo" must be a valid http:// or https:// URL.');
  }
  if (!category) {
    errors.push('Field "category" is required.');
  }
  if (!SHELF_TYPE_MAP[type]) {
    errors.push(`Field "type" must be one of: ${Object.keys(SHELF_TYPE_MAP).join(", ")}`);
  }
  if (
    /\b(credit card required|paid-only|14-day free trial only)\b/i.test(
      `${freeTier} ${description}`,
    )
  ) {
    errors.push("DevShelf only indexes permanent zero-paywall free tiers or FOSS projects.");
  }

  const targetMeta = SHELF_TYPE_MAP[type] || SHELF_TYPE_MAP.cli;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const normalized = {
    name,
    type,
    section: manifest.section ? String(manifest.section).trim() : targetMeta.section,
    category,
    description,
    url: targetUrl,
    ...(repo ? { repo } : {}),
    ...(manifest.license ? { license: String(manifest.license).trim() } : {}),
    ...(manifest.language ? { language: String(manifest.language).trim() } : {}),
    ...(freeTier ? { freeTier } : {}),
    ...(rateLimit ? { rateLimit } : {}),
    ...(manifest.installCommand ? { installCommand: String(manifest.installCommand).trim() } : {}),
    ...(Array.isArray(manifest.statusTags) ? { statusTags: manifest.statusTags } : {}),
  };

  return {
    valid: errors.length === 0,
    errors,
    slug,
    targetShelfFile: targetMeta.shelfFile,
    normalized,
  };
}

export function buildDevShelfIssueUrl(normalized, targetShelfFile = "cli-tools.json") {
  const params = new URLSearchParams({
    template: "01_submit_tool.yml",
    title: `[Submit Tool]: ${normalized.name}`,
    name: normalized.name,
    repo: normalized.repo || normalized.url || "",
    website: normalized.url || "",
    target_shelf: targetShelfFile,
    category: normalized.category || "",
  });
  return `https://github.com/RitualDev-Lab/DevShelf/issues/new?${params.toString()}`;
}

export async function syncDevShelfManifest(options = {}) {
  const manifestPath = path.resolve(process.cwd(), options.manifestPath || ".devshelf.yml");
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest file not found: ${manifestPath}`);
  }

  const raw = fs.readFileSync(manifestPath, "utf8");
  const parsed = parseDevShelfManifestYaml(raw);
  const validation = validateDevShelfManifest(parsed);
  if (!validation.valid) {
    throw new Error(`Invalid .devshelf.yml:\n- ${validation.errors.join("\n- ")}`);
  }

  const { normalized, slug, targetShelfFile } = validation;
  const issueUrl = buildDevShelfIssueUrl(normalized, targetShelfFile);

  if (options.dryRun) {
    return {
      valid: true,
      syncMode: "dry_run",
      toolName: normalized.name,
      slug,
      targetShelfFile,
      normalized,
      issueUrl,
      prUrl: "",
    };
  }

  let prUrl = "";
  let syncMode = "issue_fallback";

  if (options.githubToken) {
    const branchName = `auto-sync/${slug.slice(0, 48)}`;
    const shelfRelPath = `shelf/${targetShelfFile}`;
    const ghHeaders = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${options.githubToken}`,
      "Content-Type": "application/json",
      "User-Agent": "DevShelf-Sync-Action/1.0",
    };
    try {
      const refRes = await fetch(
        "https://api.github.com/repos/RitualDev-Lab/DevShelf/git/ref/heads/main",
        { headers: ghHeaders },
      );
      if (refRes.ok) {
        const refData = await refRes.json();
        const baseSha = refData?.object?.sha;
        if (baseSha) {
          await fetch("https://api.github.com/repos/RitualDev-Lab/DevShelf/git/refs", {
            method: "POST",
            headers: ghHeaders,
            body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: baseSha }),
          });
          const fileRes = await fetch(
            `https://api.github.com/repos/RitualDev-Lab/DevShelf/contents/${shelfRelPath}?ref=main`,
            { headers: ghHeaders },
          );
          if (fileRes.ok) {
            const fileMeta = await fileRes.json();
            const currentArray = JSON.parse(
              Buffer.from(fileMeta.content || "", "base64").toString("utf8"),
            );
            const idx = Array.isArray(currentArray)
              ? currentArray.findIndex(
                  (entry) =>
                    String(entry.name || "").toLowerCase() === normalized.name.toLowerCase(),
                )
              : -1;
            const nextArray = Array.isArray(currentArray) ? [...currentArray] : [];
            if (idx >= 0) {
              nextArray[idx] = { ...nextArray[idx], ...normalized };
            } else {
              nextArray.push(normalized);
            }
            const putRes = await fetch(
              `https://api.github.com/repos/RitualDev-Lab/DevShelf/contents/${shelfRelPath}`,
              {
                method: "PUT",
                headers: ghHeaders,
                body: JSON.stringify({
                  message: `chore(sync): auto-sync ${normalized.name} from .devshelf.yml`,
                  content: Buffer.from(`${JSON.stringify(nextArray, null, 2)}\n`, "utf8").toString(
                    "base64",
                  ),
                  sha: fileMeta.sha,
                  branch: branchName,
                }),
              },
            );
            if (putRes.ok) {
              const prRes = await fetch(
                "https://api.github.com/repos/RitualDev-Lab/DevShelf/pulls",
                {
                  method: "POST",
                  headers: ghHeaders,
                  body: JSON.stringify({
                    title: `chore(sync): update ${normalized.name} from .devshelf.yml`,
                    head: branchName,
                    base: "main",
                    body: `Automated manifest sync from \`.devshelf.yml\`.\n\n- **Tool**: ${normalized.name}\n- **Target Shelf**: \`${shelfRelPath}\`\n- **URL**: ${normalized.url}`,
                  }),
                },
              );
              if (prRes.ok) {
                const prJson = await prRes.json();
                prUrl = prJson.html_url || "";
                syncMode = "pr";
              }
            }
          }
        }
      }
    } catch {
      // Fallback to Edge Gateway API below
    }
  }

  if (!prUrl) {
    const endpoint =
      options.submissionEndpoint || "https://mcp.ritualdev.in/api/v1/devshelf/submit";
    try {
      const apiRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: "devshelf",
          item: {
            name: normalized.name,
            description: normalized.description,
            websiteUrl: normalized.url,
            repositoryUrl: normalized.repo,
            category: normalized.category,
          },
        }),
      });
      if (apiRes.ok) {
        syncMode = "api";
      }
    } catch {
      // Offline / network disabled fallback keeps prefilled issueUrl
    }
  }

  return {
    valid: true,
    syncMode,
    toolName: normalized.name,
    slug,
    targetShelfFile,
    normalized,
    issueUrl,
    prUrl,
  };
}
