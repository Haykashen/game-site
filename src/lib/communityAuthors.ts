/** Keep user identities distinct even when display names are identical. */
export function communityAuthorOptions(items: readonly { authorId?: string; author: string }[]) {
  const authors = new Map<string, string>();
  for (const item of items) {
    if (item.authorId) authors.set(item.authorId, item.author);
  }
  return [...authors].map(([value, label]) => ({ value, label }))
    .sort((left, right) => left.label.localeCompare(right.label, 'ru') || left.value.localeCompare(right.value));
}
