import packageJson from "../package.json" with { type: "json" };

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

/**
 * Uploads the Chrome zip to the Chrome Web Store as a service account, without a key file.
 *
 * The store token is short-lived, so it is fetched from `gcloud` on every run (impersonating the
 * service account in `CHROME_IMPERSONATE_SERVICE_ACCOUNT`) and handed to `wxt submit` through the
 * environment, never written to disk. The other store settings (`CHROME_PUBLISHER_ID`,
 * `CHROME_EXTENSION_ID`, `CHROME_API_VERSION`) come from the gitignored `.env.submit`.
 *
 * Extra arguments go to `wxt submit`, e.g. `pnpm release:chrome --dry-run`.
 */
if (existsSync(".env.submit")) process.loadEnvFile(".env.submit");

const serviceAccount = process.env.CHROME_IMPERSONATE_SERVICE_ACCOUNT;

if (!serviceAccount) {
  console.error("Set CHROME_IMPERSONATE_SERVICE_ACCOUNT in .env.submit (the service account's email).");
  process.exit(1);
}

const zipPath = `.output/anew-${packageJson.version}-chrome.zip`;

if (!existsSync(zipPath)) {
  execFileSync("pnpm", ["zip"], { stdio: "inherit" });
}

/** Reads the store token, keeping gcloud's impersonation notices quiet unless it fails. */
function getStoreToken() {
  try {
    return execFileSync(
      "gcloud",
      [
        "auth",
        "print-access-token",
        `--impersonate-service-account=${serviceAccount}`,
        "--scopes=https://www.googleapis.com/auth/chromewebstore",
      ],
      { encoding: "utf8", stdio: ["inherit", "pipe", "pipe"] },
    ).trim();
  } catch (error) {
    process.stderr.write(error.stderr ?? String(error));
    process.exit(1);
  }
}

const token = getStoreToken();

execFileSync("pnpm", ["wxt", "submit", "--chrome-zip", zipPath, ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, CHROME_SERVICE_ACCOUNT_ACCESS_TOKEN: token },
});
