import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cliPath = path.join(root, "bin", "cli.js");

test("DevShelf CLI compare and demo output shareable #collection URL and Markdown matrix", () => {
  const jsonOut = execFileSync(
    process.execPath,
    [cliPath, "compare", "Neon", "Supabase", "--json"],
    {
      cwd: root,
      encoding: "utf8",
    },
  );
  const parsed = JSON.parse(jsonOut);
  assert.ok(parsed.collectionUrl.startsWith("https://devshelf.ritualdev.in/#collection="));
  assert.ok(parsed.compareUrl.startsWith("https://devshelf.ritualdev.in/#compare="));
  assert.equal(parsed.tools.length, 2);
  assert.ok(parsed.nextCommand.includes("devshelf explain"));

  const mdOut = execFileSync(process.execPath, [cliPath, "demo", "--markdown"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.ok(mdOut.includes("### DevShelf Tool Comparison"));
  assert.ok(mdOut.includes("| Metric |"));
  assert.ok(mdOut.includes("https://devshelf.ritualdev.in/#collection="));
});

test("DevShelf CLI search --markdown emits shareable collection link", () => {
  const mdOut = execFileSync(process.execPath, [cliPath, "search", "postgres", "--markdown"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.ok(mdOut.includes("| Tool | Category | License | Free Tier | Link |"));
  assert.ok(mdOut.includes("https://devshelf.ritualdev.in/#collection="));
});
