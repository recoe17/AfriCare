/**
 * TEST DATA ONLY.
 * Shared checks that keep the synthetic clinic seed on the local AfriCare database.
 */

export type SyntheticSeedEnv = {
  CONFIRM_SYNTHETIC_SEED?: string | undefined;
  CONFIRM_CLOUD_DEMO?: string | undefined;
  NODE_ENV?: string | undefined;
  DATABASE_URL?: string | undefined;
};

const CLOUD_DEMO_CONFIRM = "AFRI-DEMO-CLOUD";

function isLocalAfriCare(database: { host: string; database: string }) {
  return ["localhost", "127.0.0.1"].includes(database.host) && database.database === "africare";
}

function isNeonDemoDatabase(database: { host: string; database: string }) {
  return database.host.endsWith(".neon.tech") && database.database.split("?")[0] === "africare";
}

export function describeDatabase(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return { host: url.hostname, database: url.pathname.replace(/^\//, "") };
  } catch {
    return null;
  }
}

/** Throws when the synthetic seed must not run against the current environment. */
export function assertSyntheticSeedAllowed(env: SyntheticSeedEnv) {
  if (env.CONFIRM_SYNTHETIC_SEED !== "AFRI-DEMO-01") {
    throw new Error(
      "Refusing to insert synthetic records. Set CONFIRM_SYNTHETIC_SEED=AFRI-DEMO-01 to confirm the AfriCare Demo Clinic development database.",
    );
  }
  const database = describeDatabase(env.DATABASE_URL);
  const cloudDemo = env.CONFIRM_CLOUD_DEMO === CLOUD_DEMO_CONFIRM;
  if (env.NODE_ENV === "production" && !cloudDemo) {
    throw new Error("Refusing to insert synthetic records while NODE_ENV is production.");
  }
  if (cloudDemo) {
    if (!database || !isNeonDemoDatabase(database)) {
      throw new Error(
        "Refusing cloud demo seed. DATABASE_URL must be the Neon AfriCare database named africare.",
      );
    }
    return database;
  }
  if (!database || !isLocalAfriCare(database)) {
    throw new Error(
      "Refusing to insert synthetic records. DATABASE_URL must be the local development database named africare.",
    );
  }
  return database;
}
