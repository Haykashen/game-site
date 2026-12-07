/** Only screens whose current controls need all games/editions load the lookup. */
export function routeNeedsFullCatalog(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '').toLowerCase();
  return /^\/(auctions|listings|news|discussions|users)(\/|$)/.test(path)
    || path === '/admin/market' || path.startsWith('/collection/');
}
