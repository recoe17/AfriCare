/** Dummy clinic values for Fill dummy details. Names are fictional test data. */

const FIRST_NAMES = [
  "Tendai",
  "Rudo",
  "Tafadzwa",
  "Nyasha",
  "Farai",
  "Chipo",
  "Tinashe",
  "Rumbidzai",
  "Kudzai",
  "Precious",
  "Blessing",
  "Tatenda",
  "Anesu",
  "Tariro",
  "Simba",
] as const;

const SURNAMES = [
  "Moyo",
  "Ndlovu",
  "Sibanda",
  "Ncube",
  "Dube",
  "Mpofu",
  "Khumalo",
  "Zhou",
  "Nyathi",
  "Phiri",
  "Nkomo",
  "Sithole",
  "Hove",
  "Shumba",
  "Dlamini",
] as const;

function pick<T>(items: readonly T[]): T {
  const item = items[Math.floor(Math.random() * items.length)];
  if (!item) throw new Error("Dummy name list is empty.");
  return item;
}

function digits(length: number) {
  let value = "";
  for (let i = 0; i < length; i += 1) value += String(Math.floor(Math.random() * 10));
  return value;
}

export function pickDummyClinicPerson() {
  const firstName = pick(FIRST_NAMES);
  const surname = pick(SURNAMES);
  const sex = Math.random() < 0.5 ? "FEMALE" : "MALE";
  const year = 1962 + Math.floor(Math.random() * 38);
  const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, "0");
  const day = String(1 + Math.floor(Math.random() * 27)).padStart(2, "0");
  const slug = `${firstName}.${surname}.${digits(4)}`.toLowerCase();
  return {
    firstName,
    middleName: "",
    surname,
    dateOfBirth: `${year}-${month}-${day}`,
    sex: sex as "FEMALE" | "MALE",
    phone: `+26377${digits(7)}`,
    email: `${slug}@africare.local`,
    addressLine: `${1 + Math.floor(Math.random() * 40)} Demonstration Street`,
    cityOrVillage: "Harare",
    nationalId: `${digits(2)}-${digits(6)}-A-${digits(2)}`,
    emergencyContactName: `${pick(FIRST_NAMES)} ${pick(SURNAMES)}`,
    emergencyContactPhone: `+26377${digits(7)}`,
    otherIdentifier: "",
  };
}

export const CLINIC_PLACEHOLDERS = {
  firstName: "Tendai",
  middleName: "",
  surname: "Moyo",
  dateOfBirth: "1988-03-14",
  phone: "+263771234567",
  email: "tendai.moyo@africare.local",
  addressLine: "12 Demonstration Street",
  cityOrVillage: "Harare",
  nationalId: "88-123456-A-12",
  emergencyContactName: "Rudo Ndlovu",
  emergencyContactPhone: "+263772345678",
  otherIdentifier: "",
  chiefComplaint: "Demonstration review visit",
  clinicalNotes: "Dummy clinic note for the oral. Not a real consultation.",
  systolicBp: "128",
  diastolicBp: "82",
  heartRate: "76",
  respiratoryRate: "16",
  temperatureC: "36.8",
  oxygenSaturation: "98",
  heightCm: "168",
  weightKg: "72",
} as const;
