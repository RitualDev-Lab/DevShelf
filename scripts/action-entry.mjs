import fs from "node:fs";
import { syncDevShelfManifest } from "./manifest-parser.mjs";

async function main() {
  const manifestPath = process.env.INPUT_MANIFEST_PATH || ".devshelf.yml";
  const dryRun = String(process.env.INPUT_DRY_RUN || "false").toLowerCase() === "true";
  const githubToken = process.env.INPUT_GITHUB_TOKEN || "";
  const submissionEndpoint =
    process.env.INPUT_SUBMISSION_ENDPOINT || "https://mcp.ritualdev.in/api/v1/devshelf/submit";

  const result = await syncDevShelfManifest({
    manifestPath,
    dryRun,
    githubToken,
    submissionEndpoint,
  });

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `${[
        `tool_name=${result.toolName}`,
        `valid=${result.valid}`,
        `sync_mode=${result.syncMode}`,
        `pr_url=${result.prUrl || ""}`,
        `issue_url=${result.issueUrl}`,
      ].join("\n")}\n`,
      "utf8",
    );
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    const badgeMd = `[![Verified Free on DevShelf](https://devshelf.ritualdev.in/api/v1/badges/verified/${result.slug}.svg)](https://devshelf.ritualdev.in/tools/${result.slug}.html)`;
    fs.appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [
        `### 📚 DevShelf Auto-Sync (${result.toolName})`,
        `- **Status**: Valid (\`${result.syncMode}\`)`,
        `- **Target Shelf**: \`${result.targetShelfFile}\``,
        result.prUrl
          ? `- **Upstream PR**: ${result.prUrl}`
          : `- **Submission Link**: ${result.issueUrl}`,
        `- **README Badge**: \`${badgeMd}\``,
        "",
      ].join("\n"),
      "utf8",
    );
  }

  console.log(`✅ [DevShelf Action] Verified ${result.toolName} (mode=${result.syncMode})`);
}

main().catch((err) => {
  console.error("❌ [DevShelf Action] Error:", err.message);
  process.exit(1);
});
