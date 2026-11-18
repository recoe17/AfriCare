import { DashboardServiceError } from "@/server/domain/dashboard-errors";

export type ScopedFacility = {
  id: string;
  code: string;
  name: string;
  districtId: string;
  districtCode: string;
  districtName: string;
  provinceId: string;
};

export type ScopedDistrict = {
  id: string;
  code: string;
  name: string;
};

/** Distinct districts from the caller's assigned facilities, sorted by name. */
export function uniqueDistricts(facilities: ScopedFacility[]): ScopedDistrict[] {
  const byId = new Map<string, ScopedDistrict>();
  for (const facility of facilities) {
    if (byId.has(facility.districtId)) continue;
    byId.set(facility.districtId, {
      id: facility.districtId,
      code: facility.districtCode,
      name: facility.districtName,
    });
  }
  return [...byId.values()].sort((left, right) => left.name.localeCompare(right.name));
}

export function resolveDashboardFacilities(
  facilities: ScopedFacility[],
  filters: { facilityId?: string | undefined; districtId?: string | undefined; provinceId?: string | undefined },
) {
  const known = new Map(facilities.map((facility) => [facility.id, facility]));
  if (filters.facilityId && !known.has(filters.facilityId)) {
    throw new DashboardServiceError("Report scope not found.", 404, "DASHBOARD_NOT_FOUND");
  }
  const districts = new Set(facilities.map((facility) => facility.districtId));
  const provinces = new Set(facilities.map((facility) => facility.provinceId));
  if (filters.districtId && !districts.has(filters.districtId)) {
    throw new DashboardServiceError("Report scope not found.", 404, "DASHBOARD_NOT_FOUND");
  }
  if (filters.provinceId && !provinces.has(filters.provinceId)) {
    throw new DashboardServiceError("Report scope not found.", 404, "DASHBOARD_NOT_FOUND");
  }

  let selected = facilities;
  if (filters.provinceId) {
    selected = selected.filter((facility) => facility.provinceId === filters.provinceId);
  }
  if (filters.districtId) {
    selected = selected.filter((facility) => facility.districtId === filters.districtId);
  }
  if (filters.facilityId) {
    const facility = known.get(filters.facilityId);
    if (!facility) {
      throw new DashboardServiceError("Report scope not found.", 404, "DASHBOARD_NOT_FOUND");
    }
    if (filters.districtId && facility.districtId !== filters.districtId) {
      throw new DashboardServiceError("Facility is outside the selected district.", 400, "DASHBOARD_SCOPE_MISMATCH");
    }
    if (filters.provinceId && facility.provinceId !== filters.provinceId) {
      throw new DashboardServiceError("Facility is outside the selected province.", 400, "DASHBOARD_SCOPE_MISMATCH");
    }
    selected = [facility];
  }
  return selected;
}
