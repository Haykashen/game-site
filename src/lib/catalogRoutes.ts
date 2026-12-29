/** Only screens whose current controls need all games/editions load the lookup. */
export function routeNeedsFullCatalog(pathname: string, search = ''): boolean {
  const path = pathname.replace(/\/+$/, '').toLowerCase();
  return /^\/(auctions|listings|news|discussions|users)(\/|$)/.test(path)
    || (path === '/feed' && new URLSearchParams(search).get('compose') === '1')
    || path === '/admin/market' || path === '/collection/new'
    || (path.startsWith('/collection/') && new URLSearchParams(search).get('edit') === '1');
}

export function shouldResetPageScroll(previous: string, next: string): boolean {
  const isCollection = (path: string) => path === '/collection' || path.startsWith('/collection/');
  return !(isCollection(previous) && isCollection(next));
}
