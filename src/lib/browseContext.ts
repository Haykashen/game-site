/** Drawers share their parent list's scroll position; filters and tabs distinguish lists. */
export function browseContextKey(pathname: string, search: string): string {
  const path = /^\/collection(?:\/.*)?$/.test(pathname) ? '/collection' : pathname;
  const params = new URLSearchParams(search);
  for (const key of ['item', 'compose', 'create', 'copyId', 'edit']) params.delete(key);
  if (path === '/games' || /^\/(auctions|listings)(\/|$)/.test(path)) {
    params.delete('game'); params.delete('editionId');
  }
  if (path === '/feed') {params.delete('post'); params.delete('news');}
  params.sort();
  return path + (params.size ? '?' + params.toString() : '');
}
