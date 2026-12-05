import {
  buildDevShelfIssueUrl,
  parseDevShelfManifestYaml,
  SHELF_TYPE_MAP,
  syncDevShelfManifest,
  validateDevShelfManifest,
} from "./manifest-parser.mjs";

export {
  buildDevShelfIssueUrl,
  parseDevShelfManifestYaml,
  SHELF_TYPE_MAP,
  syncDevShelfManifest,
  validateDevShelfManifest,
};

const isDirectRun = Boolean(process.argv[1]?.toLowerCase().includes("manifest-sync"));

if (isDirectRun) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const manifestArg = args.find((a) => !a.startsWith("--"));
  syncDevShelfManifest({
    manifestPath: manifestArg || ".devshelf.yml",
    dryRun,
    githubToken: process.env.GITHUB_TOKEN || "",
  })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
    })
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
}
