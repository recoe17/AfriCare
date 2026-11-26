/**
 * TEST DATA ONLY.
 * Inserts DEMO-CHART-002…010 if they are missing. Does not reseed SYN6M.
 */
import { PrismaClient } from "@prisma/client";

import { DEMO_SCORABLE_MRNS } from "../lib/risk/demo-scorable-chart";
import { ensureExtraDemoCharts } from "./demo-data";

const prisma = new PrismaClient();

async function main() {
  const clinician = await prisma.user.findUniqueOrThrow({ where: { email: "clinician@africare.local" } });
  const facility = await prisma.facility.findUniqueOrThrow({ where: { code: "AFRI-DEMO-01" } });
  await ensureExtraDemoCharts(prisma, { clinicianId: clinician.id, facilityId: facility.id });
  const ready = await prisma.patient.count({
    where: {
      identifiers: { some: { identifierValue: { in: DEMO_SCORABLE_MRNS } } },
    },
  });
  console.log(`Ready-to-score DEMO-CHART patients: ${ready}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
