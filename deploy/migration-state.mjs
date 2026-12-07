/** Compare the release's immutable migration files with Prisma's database journal. */
export function migrationState(files, rows) {
  const completed = new Set();
  for (const row of rows) {
    if (row.rolled_back_at) continue;
    if (!row.finished_at) throw new Error(`Unfinished migration: ${row.migration_name}`);
    const checksum = files.get(row.migration_name);
    if (!checksum) throw new Error(`Release is missing applied migration: ${row.migration_name}`);
    if (checksum !== row.checksum) throw new Error(`Applied migration was modified: ${row.migration_name}`);
    completed.add(row.migration_name);
  }
  const pending = [...files.keys()].filter((name) => !completed.has(name)).sort();
  const lastApplied = [...completed].sort().at(-1);
  if (lastApplied && pending.some((name) => name < lastApplied)) {
    throw new Error('A pending migration precedes an already applied migration. Review migration history.');
  }
  return pending;
}

/** Predict only the explicitly reviewed sold→closed transition while that migration is pending. */
export function recordFingerprintQuery(table, pendingDealCompletion = false) {
  if (!['games','market_entries','news_posts','discussions','users','deals','reports'].includes(table)) throw new Error('Unsupported fingerprint table');
  const status = table === 'market_entries' && pendingDealCompletion
    ? `CASE WHEN source.kind = 'listing' AND source.status_id = md5('Listing:sold')::uuid
        AND EXISTS (SELECT 1 FROM deals AS deal JOIN statuses AS state ON state.id = deal.status_id
          WHERE deal.market_entry_id = source.id AND state.entity = 'Deal' AND state.code = 'pending')
        THEN md5('Listing:closed')::uuid ELSE source.status_id END`
    : 'source.status_id';
  return `SELECT count(*)::text AS count, md5(coalesce(string_agg(source.id::text || ':' || (${status})::text, ',' ORDER BY source.id), '')) AS fingerprint FROM ${table} AS source`;
}
