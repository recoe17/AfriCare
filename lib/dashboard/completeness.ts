/** Wording for a completeness count. A zero recorded total is not treated as complete data. */
export function completenessNote(recorded: number, incomplete: number, whenPresent: string) {
  if (recorded === 0) {
    return "No stored rows in these dates, so this check was not applied. Zero is not a finding that the data is complete.";
  }
  return `${incomplete} of ${recorded} stored rows ${whenPresent}`;
}
