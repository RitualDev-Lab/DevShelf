import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { describe } from "node:test";
import { buildSubmissionEntry, parseSubmitOptions } from "../bin/lib/submit.js";

const ROOT = process.cwd();
const CLI_PATH = path.join(ROOT, "bin", "cli.js");
const SCHEMAS_DIR = path.join(ROOT, "schemas");

function loadSchemaItemDef(schemaFile: string) {
  const raw = fs.readFileSync(path.join(SCHEMAS_DIR, schemaFile), "utf8");
  const schema = JSON.parse(raw);
  return schema.items;
}

function assertMatchesSchema(entry: Record<string, unknown>, schemaFile: string) {
  const itemSchema = loadSchemaItemDef(schemaFile);
  const props = itemSchema.properties || {};

  for (const reqField of itemSchema.required || []) {
    assert.ok(
      entry[reqField] !== undefined && entry[reqField] !== null && entry[reqField] !== "",
      `[${schemaFile}] Missing required field "${reqField}" in ${JSON.stringify(entry)}`,
    );
  }

  if (itemSchema.additionalProperties === false) {
    for (const key of Object.keys(entry)) {
      assert.ok(
        Object.hasOwn(props, key),
        `[${schemaFile}] Forbidden additional property "${key}" in ${JSON.stringify(entry)}`,
      );
    }
  }

  for (const [key, val] of Object.entries(entry)) {
    const def = props[key];
    if (!def) continue;
    if (def.type === "string") {
      assert.strictEqual(typeof val, "string", `[${schemaFile}] ${key} must be string`);
      const s = val as string;
      if (typeof def.minLength === "number") {
        assert.ok(
          s.length >= def.minLength,
          `[${schemaFile}] ${key} length ${s.length} < minLength ${def.minLength}`,
        );
      }
      if (typeof def.maxLength === "number") {
        assert.ok(
          s.length <= def.maxLength,
          `[${schemaFile}] ${key} length ${s.length} > maxLength ${def.maxLength}`,
        );
      }
      if (def.pattern) {
        assert.match(s, new RegExp(def.pattern), `[${schemaFile}] ${key} failed pattern`);
      }
      if (Array.isArray(def.enum)) {
        assert.ok(def.enum.includes(s), `[${schemaFile}] ${key}="${s}" not in enum`);
      }
    } else if (def.type === "boolean") {
      assert.strictEqual(typeof val, "boolean", `[${schemaFile}] ${key} must be boolean`);
    }
  }
}

describe("DevShelf CLI Submit Flag Parsing & Schema Mapping", () => {
  test("parseSubmitOptions preserves --name, --url, --category, --desc, --free-tier", () => {
    const parsed = parseSubmitOptions([
      "submit",
      "--name",
      "CloudBox",
      "--url",
      "https://cloudbox.example.com",
      "--category",
      "free-cloud",
      "--desc",
      "Serverless object storage and edge SQLite with a perpetual free tier.",
      "--free-tier",
      "10GB storage + 100k reads/day",
    ]);

    assert.strictEqual(parsed.name, "CloudBox");
    assert.strictEqual(parsed.url, "https://cloudbox.example.com");
    assert.strictEqual(parsed.category, "free-cloud");
    assert.strictEqual(
      parsed.description,
      "Serverless object storage and edge SQLite with a perpetual free tier.",
    );
    assert.strictEqual(parsed.freeTier, "10GB storage + 100k reads/day");

    const parsedEquals = parseSubmitOptions([
      "submit",
      "--name=ApiFast",
      "--url=https://apifast.example.com",
      "-c=apis",
      "--desc=Fast developer weather and geolocation JSON API.",
      "--free-tier=1,000 req/day",
    ]);
    assert.strictEqual(parsedEquals.name, "ApiFast");
    assert.strictEqual(parsedEquals.url, "https://apifast.example.com");
    assert.strictEqual(parsedEquals.category, "apis");
    assert.strictEqual(
      parsedEquals.description,
      "Fast developer weather and geolocation JSON API.",
    );
    assert.strictEqual(parsedEquals.freeTier, "1,000 req/day");
  });

  test("buildSubmissionEntry produces schema-valid entries for all 8 shelf categories", () => {
    const cases: Array<{ category: string; shelfFile: string; schemaFile: string }> = [
      { category: "ai-tools", shelfFile: "ai-tools.json", schemaFile: "tool.schema.json" },
      { category: "cli-tools", shelfFile: "cli-tools.json", schemaFile: "tool.schema.json" },
      { category: "testing-qa", shelfFile: "testing-qa.json", schemaFile: "tool.schema.json" },
      { category: "apis", shelfFile: "apis.json", schemaFile: "api.schema.json" },
      {
        category: "free-cloud",
        shelfFile: "free-cloud.json",
        schemaFile: "free-cloud.schema.json",
      },
      { category: "perks", shelfFile: "perks.json", schemaFile: "perk.schema.json" },
      {
        category: "boilerplates",
        shelfFile: "boilerplates.json",
        schemaFile: "boilerplate.schema.json",
      },
      {
        category: "contributors-wanted",
        shelfFile: "contributors-wanted.json",
        schemaFile: "contributor.schema.json",
      },
    ];

    for (const c of cases) {
      const built = buildSubmissionEntry({
        ...parseSubmitOptions([
          "submit",
          "--name",
          "DevSample",
          "--url",
          "https://github.com/example/devsample",
          "--category",
          c.category,
          "--desc",
          "Open-source developer utility built for reproducible terminal workflows.",
          "--free-tier",
          "500MB free forever",
        ]),
      });

      assert.strictEqual(built.shelfFile, c.shelfFile);
      assert.strictEqual("submittedAt" in built.entry, false, "Must never include submittedAt");
      if (c.category !== "boilerplates") {
        assert.strictEqual(
          "freeTierCost" in built.entry,
          false,
          `[${c.category}] must not include freeTierCost`,
        );
      }
      assertMatchesSchema(built.entry, c.schemaFile);
    }
  });

  test("devshelf submit CLI parses flags end-to-end and writes schema-valid shelf entry", (t) => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "devshelf-submit-"));
    t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

    const shelfDir = path.join(tmpDir, "shelf");
    fs.mkdirSync(shelfDir, { recursive: true });
    const cloudPath = path.join(shelfDir, "free-cloud.json");
    fs.writeFileSync(cloudPath, "[]\n", "utf8");

    const stdout = execFileSync(
      process.execPath,
      [
        CLI_PATH,
        "submit",
        "--name",
        "ZeroDB",
        "--url",
        "https://zerodb.example.com",
        "--category",
        "free-cloud",
        "--desc",
        "Managed Postgres with instant branching and a generous perpetual free tier.",
        "--free-tier",
        "500MB free storage",
      ],
      {
        cwd: tmpDir,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      },
    );

    assert.match(stdout, /Added ZeroDB to shelf\/free-cloud\.json/);

    const saved = JSON.parse(fs.readFileSync(cloudPath, "utf8"));
    assert.strictEqual(saved.length, 1);
    const entry = saved[0];
    assert.strictEqual(entry.name, "ZeroDB");
    assert.strictEqual(entry.url, "https://zerodb.example.com");
    assert.strictEqual(entry.freeTier, "500MB free storage");
    assert.strictEqual("submittedAt" in entry, false);
    assert.strictEqual("freeTierCost" in entry, false);
    assertMatchesSchema(entry, "free-cloud.schema.json");
  });
});
