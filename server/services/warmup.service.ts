import { prisma } from "@/lib/db/prisma";

/**
 * Open the database and load the password verifier so the first sign-in
 * does not pay the serverless cold start while the panel is watching.
 */
export async function warmupApplication() {
  await Promise.all([
    prisma.$queryRaw`SELECT 1`,
    import("argon2"),
  ]);
  return {
    status: "ok" as const,
    service: "africare-web",
    warmedAt: new Date().toISOString(),
  };
}
