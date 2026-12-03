import fs from "node:fs/promises";
import path from "node:path";
import { validateShelfDataWithSchema } from "./schema-validator.js";

async function validate() {
  const root = process.cwd();
  const shelfDir = path.join(root, "shelf");
  const files = await fs.readdir(shelfDir);

  let total = 0;
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const content = await fs.readFile(path.join(shelfDir, file), "utf8");
    const data = JSON.parse(content.replace(/^\uFEFF/, ""));
    if (!Array.isArray(data)) {
      throw new Error(`File ${file} must contain a JSON array.`);
    }
    const { schemaFile, issues } = await validateShelfDataWithSchema(root, file, data);
    if (issues.length > 0) {
      const details = issues
        .slice(0, 10)
        .map((issue) => {
          const itemLabel =
            issue.index !== null
              ? `${(data[issue.index] as { name?: string })?.name || `#${issue.index}`}`
              : "ROOT";
          return `  - [${itemLabel}] ${issue.field}: ${issue.issue}`;
        })
        .join("\n");
      throw new Error(
        `Schema validation failed for ${file} (${schemaFile ?? "unmapped"}):\n${details}`,
      );
    }
    total += data.length;
    console.log(`✓ ${file}: ${data.length} items valid (${schemaFile}).`);
  }

  const jsonFileCount = files.filter((f) => f.endsWith(".json")).length;
  console.log(`\n🎉 All ${total} items across ${jsonFileCount} shelf files verified successfully!`);
}

validate().catch((err) => {
  console.error(err);
  process.exit(1);
});
