import type { CollectionStatsDto } from '@discvault/shared';

interface StatsCopy {
  editionId: string;
  purchasePriceMinor: number | null;
  purchaseDate: Date | null;
  createdAt: Date;
}
interface StatsEdition { id: string; gameId: string; platform: string }

/** Input is scoped to the authenticated user's acquired copies by the route. */
export function calculateCollectionStats(copies: StatsCopy[], editions: StatsEdition[]): CollectionStatsDto {
  const editionMap = new Map(editions.map(e => [e.id, e]));
  const platforms = new Map<string, {platform: string; copies: number; minor: number}>();
  const years = new Map<number, Array<{month: number; minor: number; added: number}>>();
  const monthFor = (date: Date) => {
    const year = date.getUTCFullYear();
    if (!years.has(year)) years.set(year, Array.from({length: 12}, (_, i) => ({month: i + 1, minor: 0, added: 0})));
    return years.get(year)![date.getUTCMonth()]!;
  };
  let totalMinor = 0, priced = 0, undatedMinor = 0, undated = 0;
  for (const copy of copies) {
    const platform = editionMap.get(copy.editionId)?.platform || 'Другое';
    const group = platforms.get(platform) ?? {platform, copies: 0, minor: 0};
    group.copies++;
    monthFor(copy.createdAt).added++;
    // A recorded purchase date makes its year selectable even without a price.
    if (copy.purchaseDate) monthFor(copy.purchaseDate);
    if (copy.purchasePriceMinor !== null) {
      priced++;
      totalMinor += copy.purchasePriceMinor;
      group.minor += copy.purchasePriceMinor;
      if (copy.purchaseDate) monthFor(copy.purchaseDate).minor += copy.purchasePriceMinor;
      else { undated++; undatedMinor += copy.purchasePriceMinor; }
    }
    platforms.set(platform, group);
  }
  const editionsCount = new Set(copies.map(c => c.editionId)).size;
  return {
    copiesCount: copies.length, editionsCount,
    gamesCount: new Set(copies.map(c => editionMap.get(c.editionId)?.gameId).filter(Boolean)).size,
    totalSpent: totalMinor / 100,
    averagePrice: priced ? Math.round(totalMinor / priced) / 100 : null,
    pricedCopiesCount: priced, unpricedCopiesCount: copies.length - priced,
    duplicateCopiesCount: copies.length - editionsCount,
    undatedPurchasesCount: undated, undatedSpent: undatedMinor / 100,
    platforms: [...platforms.values()].sort((a,b) => b.copies-a.copies || a.platform.localeCompare(b.platform)).map(p => ({platform:p.platform,copies:p.copies,totalSpent:p.minor/100})),
    years: [...years.entries()].sort(([a],[b]) => b-a).map(([year, months]) => ({year,months:months.map(m => ({month:m.month,spent:m.minor/100,added:m.added}))})),
  };
}
