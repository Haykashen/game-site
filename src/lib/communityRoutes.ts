/** Keep published links and copy-sharing links working after consolidating the feeds. */
export function legacyCommunityFeedUrl(kind: 'news' | 'showcase', search: string): string {
  const params = new URLSearchParams(search);
  params.set('type', kind);
  if (kind === 'news') {
    const id = params.get('item') ?? params.get('post');
    if (id) { params.set('news', id); params.delete('post'); params.delete('item'); }
  }
  if (params.get('compose') === '1' || params.has('copyId')) {
    params.set('compose', '1'); params.set('create', kind);
  }
  return `/feed?${params}`;
}
