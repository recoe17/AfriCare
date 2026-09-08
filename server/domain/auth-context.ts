import type { Facility } from "@prisma/client";

import type { PermissionCode, RoleCode } from "@/lib/auth/constants";
import type { UserAuthRecord } from "@/server/repositories/user.repository";

export type AuthFacility = {
  id: string;
  code: string;
  name: string;
  isPrimary: boolean;
};

export type AuthenticatedUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  roles: RoleCode[];
  permissions: PermissionCode[];
  facilities: AuthFacility[];
  primaryFacility: AuthFacility | null;
};

export function toAuthenticatedUser(user: UserAuthRecord): AuthenticatedUser {
  const roles = [
    ...new Set(user.userRoles.map((ur) => ur.role.code as RoleCode)),
  ];
  const permissions = [
    ...new Set(
      user.userRoles.flatMap((ur) =>
        ur.role.rolePermissions.map((rp) => rp.permission.code as PermissionCode),
      ),
    ),
  ];
  const facilities: AuthFacility[] = user.userFacilities.map((uf) => ({
    id: uf.facility.id,
    code: uf.facility.code,
    name: uf.facility.name,
    isPrimary: uf.isPrimary,
  }));
  const primaryFacility = facilities.find((f) => f.isPrimary) ?? null;

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    status: user.status,
    roles,
    permissions,
    facilities,
    primaryFacility,
  };
}

export function publicUserView(user: AuthenticatedUser) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    status: user.status,
    roles: user.roles,
    permissions: user.permissions,
    facilities: user.facilities,
    primaryFacility: user.primaryFacility,
  };
}

export type { Facility };
