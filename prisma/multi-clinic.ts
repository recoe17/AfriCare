/**
 * TEST DATA ONLY.
 * Loads the development environment file, then refuses any database that is not
 * the local AfriCare development database confirmed for the SYNMC companion batch.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { assertMultiClinicSeedAllowed } from "./multi-clinic-guards";

loadEnvFile(resolve(process.cwd(), ".env"));

assertMultiClinicSeedAllowed({
  CONFIRM_MULTI_CLINIC_SEED: process.env.CONFIRM_MULTI_CLINIC_SEED,
  CONFIRM_CLOUD_DEMO: process.env.CONFIRM_CLOUD_DEMO,
  NODE_ENV: process.env.NODE_ENV,
  DATABASE_URL: process.env.DATABASE_URL,
});

import("./multi-clinic-run").catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

function loadEnvFile(path: string) {
  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    if (process.env[key]) continue;
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}
