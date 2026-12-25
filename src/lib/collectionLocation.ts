/** Carry shelf state across drawer routes; editor-only parameters never leak back. */
export function collectionLocation(params: URLSearchParams, editionId?: string, editing = false): string {
  const query = new URLSearchParams();
  for (const key of ['tab','q','platform','region','edition','condition','completeness']) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  if (editing) query.set('edit', '1');
  const path = editionId ? `/collection/${encodeURIComponent(editionId)}` : '/collection';
  return path + (query.size ? `?${query}` : '');
}

/** Editing intent only: the wishlist entry is unchanged until the owner saves. */
export function collectionAcquisitionLocation(params: URLSearchParams, editionId: string): string {
  return collectionLocation(params, editionId, true) + '&acquire=1';
}
