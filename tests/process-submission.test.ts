import assert from "node:assert/strict";
import test from "node:test";
import { findDuplicatesInCatalog } from "../scripts/fuzzy-duplicate-detector.js";
import { apiDocumentationUrl, parseFormBody } from "../scripts/process-submission.js";

test("parseFormBody parses structured GitHub Issue Form sections", () => {
  const body = [
    "### Tool or Project Name",
    "Bruno",
    "",
    "### Target Shelf Category",
    "cli-tools.json",
    "",
    "### Project Website or Documentation URL",
    "https://www.usebruno.com",
    "",
    "### Short Description (1-2 sentences)",
    "Fast offline-first open-source API client storing collections in Git.",
  ].join("\n");

  const parsed = parseFormBody(body);
  assert.equal(parsed["tool or project name"], "Bruno");
  assert.equal(parsed["target shelf category"], "cli-tools.json");
  assert.equal(parsed["project website or documentation url"], "https://www.usebruno.com");
  assert.match(parsed["short description (1-2 sentences)"], /API client/);
});

test("parseFormBody falls back to free-form Markdown headings and bullets (Issue #379 style)", () => {
  const body = [
    "## GimmeProxy",
    "",
    "- Category: Free & Public APIs / Developer Tools",
    "- Website: https://gimmeproxy.com/",
    "- API reference: https://gimmeproxy.com/docs",
    "- Free endpoint: `GET https://gimmeproxy.com/api/getProxy`",
    "- Free access: 50 requests per IP per day without an account or API key. Returns one checked proxy.",
    "",
    "The keyless endpoint returned HTTP 200 with `Rate-Limit-Total: 50` and `Access-Control-Allow-Origin: *`.",
    "",
    "Disclosure: Oddbench maintains GimmeProxy.",
  ].join("\n");

  const parsed = parseFormBody(body, "Free public API submission: GimmeProxy");
  assert.equal(parsed.name, "GimmeProxy");
  assert.equal(parsed.website, "https://gimmeproxy.com/");
  assert.equal(parsed.category, "Free & Public APIs / Developer Tools");
  assert.equal(parsed.auth, "No Key");
  assert.equal(parsed.cors, "Yes");
  assert.match(parsed.rateLimit, /50 requests per IP per day/i);
  assert.doesNotMatch(parsed.description, /Oddbench/);
});

test("API links retain documentation sections without splitting duplicate identities", () => {
  const url = apiDocumentationUrl("https://www.example.org/docs/?utm_source=link#PwnedPasswords");
  assert.equal(url, "https://example.org/docs#PwnedPasswords");
  assert.equal(
    apiDocumentationUrl("https://example.org/docs#section-3"),
    "https://example.org/docs#section-3",
  );
  assert.equal(
    apiDocumentationUrl("https://example.org/docs#token=private"),
    "https://example.org/docs",
  );
  assert.equal(apiDocumentationUrl(""), "");
  const duplicate = findDuplicatesInCatalog(
    { name: "Different name", url: "https://example.org/docs#other" },
    [{ name: "Original", url }],
  );
  assert.ok(duplicate.isDuplicate);
});
