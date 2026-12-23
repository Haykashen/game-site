/** The current year remains selectable even for an empty collection. */
export function collectionYears(years: readonly {year: number}[], currentYear: number): number[] {
  return [...new Set([currentYear, ...years.map(item => item.year)])].sort((a,b) => b-a);
}
