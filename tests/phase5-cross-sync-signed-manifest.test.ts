import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import {
  transformSignedMcpServerToDevShelf,
  validateMcpServerRecord,
  verifySignedRegistryManifest,
} from "../scripts/registry-sync.js";
import { validateShelfDataWithSchema } from "../scripts/schema-validator.js";

describe("Phase 5 (DevShelf): Consolidated Schema Validation & Signed Registry Manifest Sync", () => {
  it("verifies signed MCPShelf manifest, validates MCP server.schema.json, and transforms into valid tool.schema.json entry", async () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
    const pubPem = publicKey.export({ type: "spki", format: "pem" }).toString();
    const privPem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

    const unsignedManifest = {
      $schema: "https://mcp.ritualdev.in/schemas/v1-registry.json",
      version: "1.3.0",
      apiVersion: "v1",
      updatedAt: new Date().toISOString(),
      totalServers: 1,
      categories: ["security"],
      semanticTags: ["model-context-protocol"],
      servers: [
        {
          id: "io.github.ritualdev-lab/dbshield",
          name: "io.github.ritualdev-lab/dbshield",
          title: "DBShield",
          description:
            "Zero-trust SQL/Redis firewall and PII wire masker for autonomous database agents.",
          repositoryUrl: "https://github.com/RitualDev-Lab/DBShield",
          trustScore: 9.7,
          runtime: "npx",
          packageIdentifier: "@ritualdev-lab/dbshield",
        },
      ],
    };

    const payloadSha256 = crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          $schema: unsignedManifest.$schema,
          version: unsignedManifest.version,
          apiVersion: unsignedManifest.apiVersion,
          updatedAt: unsignedManifest.updatedAt,
          totalServers: unsignedManifest.totalServers,
          categories: unsignedManifest.categories,
          semanticTags: unsignedManifest.semanticTags,
          servers: unsignedManifest.servers,
        }),
        "utf8",
      )
      .digest("hex");
    const sig = crypto.sign(null, Buffer.from(payloadSha256, "utf8"), privPem).toString("base64");

    const signed = {
      ...unsignedManifest,
      signature: {
        algorithm: "ed25519" as const,
        keyId: "key-1",
        signedAt: new Date().toISOString(),
        payloadSha256,
        signature: sig,
      },
    };

    assert.equal(verifySignedRegistryManifest(signed, pubPem).valid, true);
    assert.equal(
      verifySignedRegistryManifest({ ...signed, totalServers: 42 }, pubPem).valid,
      false,
    );

    const syncedTool = transformSignedMcpServerToDevShelf(signed.servers[0]);
    const toolValidation = await validateShelfDataWithSchema(process.cwd(), "ai-tools.json", [
      syncedTool,
    ]);
    assert.deepEqual(toolValidation.issues, []);

    const mcpServerCheck = validateMcpServerRecord(process.cwd(), {
      $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
      name: "io.github.ritualdev-lab/dbshield",
      description: "Zero-trust database proxy for AI coding agents.",
      version: "0.2.1",
      packages: [
        {
          registryType: "npm",
          identifier: "@ritualdev-lab/dbshield",
          version: "0.2.1",
          transport: { type: "stdio" },
        },
      ],
    });
    assert.deepEqual(mcpServerCheck.errors, []);
    assert.equal(mcpServerCheck.valid, true);
  });
});
