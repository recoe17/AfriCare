import { DashboardServiceError } from "@/server/domain/dashboard-errors";

export type ScopedFacility = {
  id: string;
  code: string;
  name: string;
  districtId: string;
  provinceId: string;
};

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
