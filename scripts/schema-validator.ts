import fs from "node:fs/promises";
import path from "node:path";
import type { ErrorObject, ValidateFunction } from "ajv";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

export const SHELF_SCHEMA_MAP: Record<string, string> = {
  "ai-tools.json": "tool.schema.json",
  "cli-tools.json": "tool.schema.json",
  "testing-qa.json": "tool.schema.json",
  "apis.json": "api.schema.json",
  "boilerplates.json": "boilerplate.schema.json",
  "contributors-wanted.json": "contributor.schema.json",
  "free-cloud.json": "free-cloud.schema.json",
  "perks.json": "perk.schema.json",
};

export interface SchemaValidationIssue {
  index: number | null;
  field: string;
  issue: string;
}

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);

const validatorCache = new Map<string, ValidateFunction>();

async function getValidator(root: string, schemaFile: string): Promise<ValidateFunction> {
  const cached = validatorCache.get(schemaFile);
  if (cached) return cached;

  const schemaPath = path.join(root, "schemas", schemaFile);
  const raw = await fs.readFile(schemaPath, "utf8");
  const schema = JSON.parse(raw.replace(/^\uFEFF/, "")) as { $id?: string };
  const schemaId = schema.$id;
  const existing = schemaId ? ajv.getSchema(schemaId) : undefined;
  const validate = existing ?? ajv.compile(schema);
  validatorCache.set(schemaFile, validate);
  return validate;
}

function formatAjvError(error: ErrorObject): SchemaValidationIssue {
  const parts = error.instancePath.split("/").filter(Boolean);
  let index: number | null = null;
  if (parts.length > 0 && /^\d+$/.test(parts[0])) {
    index = Number.parseInt(parts[0], 10);
  }

  let field = parts.slice(index !== null ? 1 : 0).join(".");
  if (error.keyword === "required" && typeof error.params?.missingProperty === "string") {
    field = field ? `${field}.${error.params.missingProperty}` : error.params.missingProperty;
  } else if (
    error.keyword === "additionalProperties" &&
    typeof error.params?.additionalProperty === "string"
  ) {
    field = field ? `${field}.${error.params.additionalProperty}` : error.params.additionalProperty;
  }

  const issue =
    error.keyword === "additionalProperties" && typeof error.params?.additionalProperty === "string"
      ? `Unknown property '${error.params.additionalProperty}' is not permitted by schema`
      : error.message || "Schema validation failed";

  return {
    index,
    field: field || "schema",
    issue,
  };
}

export async function validateShelfDataWithSchema(
  root: string,
  shelfFile: string,
  data: unknown,
): Promise<{ schemaFile: string | null; issues: SchemaValidationIssue[] }> {
  const schemaFile = SHELF_SCHEMA_MAP[shelfFile] ?? null;
  if (!schemaFile) {
    return {
      schemaFile: null,
      issues: [
        {
          index: null,
          field: "schema",
          issue: `No JSON schema mapping registered for '${shelfFile}'.`,
        },
      ],
    };
  }

  const validate = await getValidator(root, schemaFile);
  const valid = validate(data);
  if (valid || !validate.errors) {
    return { schemaFile, issues: [] };
  }

  return {
    schemaFile,
    issues: validate.errors.map(formatAjvError),
  };
}
