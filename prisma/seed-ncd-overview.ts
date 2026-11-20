import { PrismaClient } from "@prisma/client";

import { NCD_OVERVIEW_TARGET } from "../lib/research/demo-prediction-overview";
import { assignNcdOverviewToExistingPatients } from "./demo-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Assigning NCD overview labels to existing dummy clinic records…");
  const facility = await prisma.facility.findUnique({ where: { code: "AFRI-DEMO-01" } });
  const clinician = await prisma.user.findUnique({ where: { email: "clinician@africare.local" } });
  if (!facility || !clinician) {
    throw new Error("Run the development seed first (AfriCare Demo Clinic and clinician are required).");
  }
  const assigned = await assignNcdOverviewToExistingPatients(prisma, {
    clinicianId: clinician.id,
    facilityId: facility.id,
  });
  console.log(`Assigned inserted NCD labels to ${assigned} existing clinic records (target ${NCD_OVERVIEW_TARGET}).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
