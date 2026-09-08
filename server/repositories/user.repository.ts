import type { Permission, Prisma, Role, User, UserFacility, Facility } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

export type UserAuthRecord = User & {
  userRoles: Array<{ role: Role & { rolePermissions: Array<{ permission: Permission }> } }>;
  userFacilities: Array<UserFacility & { facility: Facility }>;
};

const authInclude = {
  userRoles: {
    include: {
      role: {
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      },
    },
  },
  userFacilities: {
    include: { facility: true },
  },
} satisfies Prisma.UserInclude;

export async function findUserByEmailForAuth(email: string): Promise<UserAuthRecord | null> {
  return prisma.user.findFirst({
    where: {
      email: { equals: email, mode: "insensitive" },
      deletedAt: null,
    },
    include: authInclude,
  });
}

export async function findUserByIdForAuth(userId: string): Promise<UserAuthRecord | null> {
  return prisma.user.findFirst({
    where: {
      id: userId,
      deletedAt: null,
    },
    include: authInclude,
  });
}
