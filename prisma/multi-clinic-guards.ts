/**
 * TEST DATA ONLY.
 * Shared checks that keep the multi-clinic companion seed on the local AfriCare database.
 */

import { describeDatabase, type SyntheticSeedEnv } from "./synthetic-clinic-guards";
import { MULTI_CLINIC_CONFIRM } from "./multi-clinic-plan";

export type MultiClinicSeedEnv = SyntheticSeedEnv & {
  CONFIRM_MULTI_CLINIC_SEED?: string | undefined;
};

/** Throws when the multi-clinic companion seed must not run against the current environment. */
export function assertMultiClinicSeedAllowed(env: MultiClinicSeedEnv) {
  if (env.CONFIRM_MULTI_CLINIC_SEED !== MULTI_CLINIC_CONFIRM) {
    throw new Error(
      `Refusing to insert multi-clinic synthetic records. Set CONFIRM_MULTI_CLINIC_SEED=${MULTI_CLINIC_CONFIRM} to confirm the companion demonstration batch.`,
    );
  }
  const database = describeDatabase(env.DATABASE_URL);
  const cloudDemo = env.CONFIRM_CLOUD_DEMO === "AFRI-DEMO-CLOUD";
  if (env.NODE_ENV === "production" && !cloudDemo) {
    throw new Error("Refusing to insert multi-clinic synthetic records while NODE_ENV is production.");
  }
  if (cloudDemo) {
    if (!database || !database.host.endsWith(".neon.tech") || database.database.split("?")[0] !== "africare") {
      throw new Error(
        "Refusing cloud demo seed. DATABASE_URL must be the Neon AfriCare database named africare.",
      );
    }
    return database;
  }
  if (!database || !["localhost", "127.0.0.1"].includes(database.host) || database.database !== "africare") {
    throw new Error(
      "Refusing to insert multi-clinic synthetic records. DATABASE_URL must be the local development database named africare.",
    );
  }
  return database;
}

export { describeDatabase };
