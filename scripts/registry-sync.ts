import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import addFormats from "ajv-formats";

export interface ManifestSignatureBlock {
  algorithm: "ed25519";
  keyId: string;
  signedAt: string;
  payloadSha256: string;
  signature: string;
}

export interface SignedRegistryManifest {
  $schema: string;
  version: string;
  apiVersion: string;
  updatedAt: string;
  totalServers: number;
  categories: string[];
  semanticTags: string[];
  servers: Record<string, unknown>[];
  signature?: ManifestSignatureBlock;
}

function canonicalPayloadForSigning(manifest: SignedRegistryManifest): string {
  return JSON.stringify({
    $schema: manifest.$schema,
    version: manifest.version,
    apiVersion: manifest.apiVersion,
    updatedAt: manifest.updatedAt,
    totalServers: manifest.totalServers,
    categories: manifest.categories,
    semanticTags: manifest.semanticTags,
    servers: manifest.servers,
  });
}

export function verifySignedRegistryManifest(
  manifest: SignedRegistryManifest,
  publicKeyPem: string,
): { valid: boolean; reason?: string; keyId?: string } {
  if (!manifest.signature) {
    return { valid: false, reason: "Missing Ed25519 signature block on registry manifest" };
  }
  const { algorithm, payloadSha256, signature, keyId } = manifest.signature;
  if (algorithm !== "ed25519") {
    return { valid: false, reason: `Unsupported signature algorithm: ${String(algorithm)}` };
  }
  const canonical = canonicalPayloadForSigning(manifest);
  const actualHash = crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
  if (actualHash !== payloadSha256) {
    return { valid: false, reason: "Manifest payload SHA-256 digest mismatch" };
  }
  try {
    const ok = crypto.verify(
      null,
      Buffer.from(payloadSha256, "utf8"),
      publicKeyPem,
      Buffer.from(signature, "base64"),
    );
    return ok ? { valid: true, keyId } : { valid: false, reason: "Ed25519 signature invalid" };
  } catch (err) {
    return {
      valid: false,
      reason: `Signature error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function validateMcpServerRecord(
  root: string,
  serverManifest: unknown,
): { valid: boolean; errors: string[] } {
  const schemaPath = path.join(root, "schemas", "server.schema.json");
  const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8").replace(/^\uFEFF/, ""));
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  const valid = Boolean(validate(serverManifest));
  const errors = (validate.errors || []).map(
    (e) => `${e.instancePath || "/"}: ${e.message || "invalid"}`,
  );
  return { valid, errors };
}

export function transformSignedMcpServerToDevShelf(server: Record<string, unknown>) {
  const rawDesc = String(
    server.description || "Verified Model Context Protocol server integration.",
  ).trim();
  const description =
    rawDesc.length > 300 ? `${rawDesc.slice(0, 297).trimEnd()}...` : rawDesc.padEnd(10, ".");
  const repo = String(server.repositoryUrl || "").startsWith("http")
    ? String(server.repositoryUrl)
    : undefined;
  const url = String(server.websiteUrl || "").startsWith("http")
    ? String(server.websiteUrl)
    : undefined;
  const name = String(server.title || server.name || server.id || "MCP Server");
  const slug = String(server.id || name)
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .toLowerCase();

  return {
    id: slug,
    name,
    ...(repo ? { repo } : {}),
    ...(url || !repo ? { url: url || "https://mcp.ritualdev.in" } : {}),
    category: "AI Coding & MCP",
    description,
    language: String(server.runtime || "") === "uvx" ? "Python / uvx" : "TypeScript / Node.js",
    license: "Open Source",
    featured: Number(server.trustScore || 0) >= 9,
    mcpCommand: `${String(server.runtime || "") === "uvx" ? "uvx" : "npx -y"} ${String(server.packageIdentifier || server.id || slug)}`,
    statusTags: ["Model Context Protocol", "Zero Paywall"],
    sourceOrigin: "MCPShelf Signed Registry",
    shelfCategory: "ai-tools",
  };
}
