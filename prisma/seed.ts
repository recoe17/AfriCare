import { PrismaClient, UserStatus } from "@prisma/client";

import { hashPassword } from "../lib/auth/password";
import { PERMISSIONS, ROLES } from "../lib/auth/constants";
import { seedDemonstrationData } from "./demo-data";
import {
  DEMO_DISTRICTS,
  DEMO_FACILITIES,
  DEMO_PROVINCE,
  SYNTHETIC_HOST_FACILITY_CODE,
  extraFacilityCodesForUser,
} from "./demo-facilities";

const prisma = new PrismaClient();

/** Development-only default password. Override with SEED_DEV_PASSWORD. Never use in production. */
const DEV_PASSWORD = process.env.SEED_DEV_PASSWORD ?? "AfriCare-Dev-Only-2026!";

const permissionDefs: Array<{ code: string; name: string }> = Object.values(PERMISSIONS).map(
  (code) => ({
    code,
    name: code.replaceAll("_", " "),
  }),
);

const roleDefs: Array<{ code: string; name: string; permissions: string[] }> = [
  {
    code: ROLES.SYSTEM_ADMIN,
    name: "System Administrator",
    permissions: Object.values(PERMISSIONS),
  },
  {
    code: ROLES.FACILITY_ADMIN,
    name: "Facility Administrator",
    permissions: [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.PATIENT_CREATE,
      PERMISSIONS.PATIENT_UPDATE,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.ENCOUNTER_CREATE,
      PERMISSIONS.ALLERGY_READ,
      PERMISSIONS.ALLERGY_CREATE,
      PERMISSIONS.ALLERGY_UPDATE,
      PERMISSIONS.USER_READ,
      PERMISSIONS.USER_CREATE,
      PERMISSIONS.USER_UPDATE,
      PERMISSIONS.FACILITY_READ,
      PERMISSIONS.FACILITY_MANAGE,
      PERMISSIONS.AUDIT_LOG_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ],
  },
  {
    code: ROLES.CLINICIAN,
    name: "Clinician",
    permissions: [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.PATIENT_CREATE,
      PERMISSIONS.PATIENT_UPDATE,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.ENCOUNTER_CREATE,
      PERMISSIONS.ENCOUNTER_UPDATE,
      PERMISSIONS.VITAL_READ,
      PERMISSIONS.VITAL_CREATE,
      PERMISSIONS.DIAGNOSIS_READ,
      PERMISSIONS.DIAGNOSIS_CREATE,
      PERMISSIONS.MEDICATION_READ,
      PERMISSIONS.MEDICATION_CREATE,
      PERMISSIONS.ALLERGY_READ,
      PERMISSIONS.ALLERGY_CREATE,
      PERMISSIONS.ALLERGY_UPDATE,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.LAB_RESULT_CREATE,
      PERMISSIONS.RISK_ASSESSMENT_READ,
      PERMISSIONS.RISK_ASSESSMENT_CREATE,
      PERMISSIONS.FACILITY_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ],
  },
  {
    code: ROLES.NURSE,
    name: "Nurse",
    permissions: [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.ENCOUNTER_CREATE,
      PERMISSIONS.VITAL_READ,
      PERMISSIONS.VITAL_CREATE,
      PERMISSIONS.MEDICATION_READ,
      PERMISSIONS.ALLERGY_READ,
      PERMISSIONS.ALLERGY_CREATE,
      PERMISSIONS.ALLERGY_UPDATE,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.FACILITY_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ],
  },
  {
    code: ROLES.LAB_TECHNICIAN,
    name: "Laboratory Technician",
    permissions: [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.LAB_RESULT_READ,
      PERMISSIONS.LAB_RESULT_CREATE,
      PERMISSIONS.FACILITY_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ],
  },
  {
    code: ROLES.RECORDS_OFFICER,
    name: "Records Officer",
    permissions: [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.PATIENT_CREATE,
      PERMISSIONS.PATIENT_UPDATE,
      PERMISSIONS.ENCOUNTER_READ,
      PERMISSIONS.ALLERGY_READ,
      PERMISSIONS.ALLERGY_CREATE,
      PERMISSIONS.ALLERGY_UPDATE,
      PERMISSIONS.FACILITY_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ],
  },
  {
    code: ROLES.PUBLIC_HEALTH_OFFICER,
    name: "Public Health Officer",
    permissions: [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.SURVEILLANCE_READ,
      PERMISSIONS.SURVEILLANCE_CREATE,
      PERMISSIONS.FACILITY_READ,
      PERMISSIONS.AUTH_SESSION_READ,
    ],
  },
];

const users = [
  {
    email: "admin@africare.local",
    firstName: "Ada",
    lastName: "Admin",
    role: ROLES.SYSTEM_ADMIN,
    primaryOnly: true,
  },
  {
    email: "clinician@africare.local",
    firstName: "Chipo",
    lastName: "Clinician",
    role: ROLES.CLINICIAN,
    primaryOnly: true,
  },
  {
    email: "nurse@africare.local",
    firstName: "Nyasha",
    lastName: "Nurse",
    role: ROLES.NURSE,
    primaryOnly: true,
  },
  {
    email: "lab@africare.local",
    firstName: "Leo",
    lastName: "Labtech",
    role: ROLES.LAB_TECHNICIAN,
    primaryOnly: true,
  },
  {
    email: "records@africare.local",
    firstName: "Rudo",
    lastName: "Records",
    role: ROLES.RECORDS_OFFICER,
    primaryOnly: true,
  },
  {
    email: "publichealth@africare.local",
    firstName: "Panganai",
    lastName: "PublicHealth",
    role: ROLES.PUBLIC_HEALTH_OFFICER,
    primaryOnly: true,
  },
  {
    email: "inactive@africare.local",
    firstName: "Ian",
    lastName: "Inactive",
    role: ROLES.NURSE,
    status: UserStatus.INACTIVE,
    primaryOnly: true,
  },
];

async function main() {
  const passwordHash = await hashPassword(DEV_PASSWORD);

  const province = await prisma.province.upsert({
    where: { code: DEMO_PROVINCE.code },
    update: { name: DEMO_PROVINCE.name, isActive: true },
    create: { code: DEMO_PROVINCE.code, name: DEMO_PROVINCE.name, isActive: true },
  });

  const districtsByCode = new Map<string, { id: string; code: string }>();
  for (const definition of DEMO_DISTRICTS) {
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: definition.code } },
      update: { name: definition.name, isActive: true },
      create: {
        provinceId: province.id,
        code: definition.code,
        name: definition.name,
        isActive: true,
      },
    });
    districtsByCode.set(definition.code, district);
  }

  const facilitiesByCode = new Map<string, { id: string; code: string; districtId: string }>();
  for (const definition of DEMO_FACILITIES) {
    const district = districtsByCode.get(definition.districtCode);
    if (!district) {
      throw new Error(`Demonstration district ${definition.districtCode} was not created.`);
    }
    const facility = await prisma.facility.upsert({
      where: { code: definition.code },
      update: {
        name: definition.name,
        isActive: true,
        districtId: district.id,
        facilityType: definition.facilityType,
      },
      create: {
        districtId: district.id,
        code: definition.code,
        name: definition.name,
        facilityType: definition.facilityType,
        isActive: true,
      },
    });
    facilitiesByCode.set(definition.code, facility);
  }

  const primaryFacility = facilitiesByCode.get(SYNTHETIC_HOST_FACILITY_CODE);
  const centralDistrict = districtsByCode.get("HRE-CEN");
  if (!primaryFacility || !centralDistrict) {
    throw new Error("AfriCare Demo Clinic (AFRI-DEMO-01) was not created.");
  }

  for (const p of permissionDefs) {
    await prisma.permission.upsert({
      where: { code: p.code },
      update: { name: p.name },
      create: { code: p.code, name: p.name },
    });
  }

  for (const role of roleDefs) {
    const dbRole = await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, isSystem: true },
      create: {
        code: role.code,
        name: role.name,
        description: `${role.name} (seeded)`,
        isSystem: true,
      },
    });

    for (const permCode of role.permissions) {
      const permission = await prisma.permission.findUniqueOrThrow({ where: { code: permCode } });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: dbRole.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: dbRole.id, permissionId: permission.id },
      });
    }
  }

  for (const u of users) {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: u.role } });
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        firstName: u.firstName,
        lastName: u.lastName,
        passwordHash,
        status: u.status ?? UserStatus.ACTIVE,
        deletedAt: null,
      },
      create: {
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        passwordHash,
        status: u.status ?? UserStatus.ACTIVE,
      },
    });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: {},
      create: { userId: user.id, roleId: role.id },
    });

    await prisma.userFacility.upsert({
      where: {
        userId_facilityId: { userId: user.id, facilityId: primaryFacility.id },
      },
      update: { isPrimary: true },
      create: {
        userId: user.id,
        facilityId: primaryFacility.id,
        isPrimary: true,
      },
    });

    for (const facilityCode of extraFacilityCodesForUser(u.email)) {
      const facility = facilitiesByCode.get(facilityCode);
      if (!facility) {
        throw new Error(`Demonstration facility ${facilityCode} was not created.`);
      }
      await prisma.userFacility.upsert({
        where: {
          userId_facilityId: { userId: user.id, facilityId: facility.id },
        },
        update: { isPrimary: false },
        create: {
          userId: user.id,
          facilityId: facility.id,
          isPrimary: false,
        },
      });
    }
  }

  const clinician = await prisma.user.findUniqueOrThrow({ where: { email: "clinician@africare.local" } });
  await seedDemonstrationData(prisma, {
    clinicianId: clinician.id,
    facilityId: primaryFacility.id,
    districtId: centralDistrict.id,
    provinceId: province.id,
  });

  console.log("AfriCare development seed complete.");
  console.log("Demonstration patients: Tendai DemoChart and Rudo DemoScore.");
  console.log("NCD overview labels on existing SYN6M records: npx tsx prisma/seed-ncd-overview.ts");
  console.log("Dev password is configured via SEED_DEV_PASSWORD (see .env.example).");
  console.log(
    `Demonstration facilities: ${DEMO_FACILITIES.map((facility) => facility.code).join(", ")}. SYN6M host remains ${SYNTHETIC_HOST_FACILITY_CODE}.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
