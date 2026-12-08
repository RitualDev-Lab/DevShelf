import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import {
  detectInstalledClients,
  installMcpServer,
  listInstalledMcpServers,
  uninstallMcpServer,
} from "../bin/lib/mcp-installer.js";
import {
  computeToolAgentMetrics,
  estimateCompactedTokens,
} from "../scripts/agent-trust-metrics.ts";
import {
  buildStaticBadges,
  generateSandboxBadgeSvg,
  generateTokenBadgeSvg,
} from "../scripts/generate-badges.ts";

const execFileAsync = promisify(execFile);

describe("Phase 1: IDE Auto-Installer (Zed/VS Code/Backup), Token Footprint & Sandbox Metrics", () => {
  it("auto-detects installed IDE configs in temp home directories without polluting missing targets", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "devshelf-detect-"));
    try {
      const zedPath = path.join(tmpDir, ".config", "zed", "settings.json");
      const cursorPath = path.join(tmpDir, ".cursor", "mcp.json");
      const claudePath = path.join(tmpDir, "Claude", "claude_desktop_config.json");
      const windsurfPath = path.join(tmpDir, ".codeium", "windsurf", "mcp_config.json");
      const vscodePath = path.join(tmpDir, "Code", "User", "mcp.json");

      fs.mkdirSync(path.dirname(zedPath), { recursive: true });
      fs.writeFileSync(zedPath, JSON.stringify({ theme: "Zed Dark" }), "utf8");

      const detected = detectInstalledClients({
        paths: {
          claude: claudePath,
          cursor: cursorPath,
          windsurf: windsurfPath,
          zed: zedPath,
          vscode: vscodePath,
        },
      });
      const activeClients = detected.filter((d) => d.detected).map((d) => d.client);
      assert.deepEqual(activeClients, ["zed"]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("reads/writes Zed context_servers and creates timestamped .bak backups on existing configs", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "devshelf-zed-"));
    try {
      const zedPath = path.join(tmpDir, "zed-settings.json");
      fs.writeFileSync(
        zedPath,
        JSON.stringify({
          context_servers: { existing: { command: { path: "npx", args: ["-y", "old"], env: {} } } },
        }),
        "utf8",
      );

      const res = installMcpServer("agentshield", {
        autoDetect: true,
        paths: {
          claude: path.join(tmpDir, "missing-claude", "c.json"),
          cursor: path.join(tmpDir, "missing-cursor", "c.json"),
          windsurf: path.join(tmpDir, "missing-windsurf", "c.json"),
          zed: zedPath,
          vscode: path.join(tmpDir, "missing-vscode", "c.json"),
        },
      });

      assert.equal(res.results.length, 1);
      assert.equal(res.results[0].client, "zed");
      assert.equal(res.results[0].success, true);
      assert.ok(res.results[0].backupPath && fs.existsSync(res.results[0].backupPath));

      const saved = JSON.parse(fs.readFileSync(zedPath, "utf8"));
      assert.ok(saved.context_servers.existing);
      assert.equal(saved.context_servers.agentshield.command.path, "npx");
      assert.deepEqual(saved.context_servers.agentshield.command.args, [
        "-y",
        "@ritualdev-lab/agentshield",
        "mcp",
      ]);

      const listed = listInstalledMcpServers({
        paths: { zed: zedPath },
      });
      assert.ok(listed.zed.servers.agentshield);

      const unRes = uninstallMcpServer("agentshield", {
        target: "zed",
        paths: { zed: zedPath },
      });
      assert.equal(unRes.results[0].action, "removed");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("supports devshelf cli install --target zed --dry-run --json", async () => {
    const cliPath = path.resolve(process.cwd(), "bin", "cli.js");
    const { stdout } = await execFileAsync(
      process.execPath,
      [cliPath, "install", "agentshield", "--target", "zed", "--dry-run", "--json"],
      { encoding: "utf8" },
    );
    const parsed = JSON.parse(stdout);
    assert.equal(parsed.results[0].client, "zed");
    assert.equal(parsed.results[0].action, "dry-run");
    assert.ok(parsed.results[0].payload.command);
  });

  it("computes tokenFootprint, SkillPrism compactedTokens, and sandboxScore deterministically", () => {
    const safeTool = computeToolAgentMetrics({
      name: "AgentShield",
      type: "ai",
      firstParty: true,
      mcpCommand: "npx -y @ritualdev-lab/agentshield mcp",
      verifiedZeroPaywall: true,
      description: "Zero-leak runtime sandbox",
    });
    assert.equal(safeTool.sandboxTier, "Zero-Leak Verified");
    assert.equal(safeTool.zeroLeakVerified, true);
    assert.ok(safeTool.sandboxScore >= 9.6);
    assert.ok(safeTool.tokenFootprint >= 160);
    assert.equal(safeTool.compactedTokens, estimateCompactedTokens(safeTool.tokenFootprint));

    const unsignedTool = computeToolAgentMetrics({
      name: "Raw Binary Tool",
      type: "cli",
      nativeBinary: true,
      codeSigned: false,
      description: "Executes arbitrary shell command scripts",
    });
    assert.equal(unsignedTool.sandboxTier, "Sandbox Caution");
    assert.equal(unsignedTool.zeroLeakVerified, false);
    assert.ok(unsignedTool.sandboxScore < 7.5);
  });

  it("generates tokens/<slug>.svg and sandbox/<slug>.svg SVG badges safely", async () => {
    const tokSvg = generateTokenBadgeSvg("Test <Tool>", 200, 70);
    assert.ok(tokSvg.startsWith("<svg") && tokSvg.includes("~200 (70 SkillPrism)"));
    assert.ok(tokSvg.includes("Test &lt;Tool&gt;"));

    const sbxSvg = generateSandboxBadgeSvg("Test <Tool>", 9.6, "Zero-Leak Verified");
    assert.ok(sbxSvg.startsWith("<svg") && sbxSvg.includes("Zero-Leak Verified 9.6"));
    assert.ok(sbxSvg.includes("#10b981"));

    await buildStaticBadges();
    const badgesDir = path.join(process.cwd(), "site", "api", "v1", "badges");
    assert.ok(fs.existsSync(path.join(badgesDir, "tokens.svg")));
    assert.ok(fs.existsSync(path.join(badgesDir, "sandbox.svg")));
    assert.ok(fs.existsSync(path.join(badgesDir, "tokens", "agentshield.svg")));
    assert.ok(fs.existsSync(path.join(badgesDir, "sandbox", "agentshield.svg")));

    const heuristicSvg = generateSandboxBadgeSvg(
      "MAILALO Public Discovery API",
      9.3,
      "DevShelf heuristic score",
    );
    assert.ok(heuristicSvg.includes("DevShelf heuristic score (9.3/10)"));
    assert.equal(heuristicSvg.includes("Zero-Leak Verified"), false);
  });
});
