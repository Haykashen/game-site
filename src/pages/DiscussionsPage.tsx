import { useLocation } from 'react-router-dom';
import { useCallback, useState } from 'react';
import { fetchGameDetail } from '../api/catalog';
import { useApiResource } from '../hooks/useApiResource';
import { useStatusFilter } from '../hooks/useStatusFilter';
import { CommunityActions } from '../components/community/CommunityActions';
import { MessagesSquare } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { DiscussionCard } from '../components/discussions/DiscussionCard';
import { DiscussionDrawer } from '../components/discussions/DiscussionDrawer';
import { FeedEmpty } from '../components/feed/FeedEmpty';
import { PageHeading } from '../components/PageHeading';
import { SearchToolbar } from '../components/SearchToolbar';
import { useAuth } from '../context/AuthContext';
import { useCollection } from '../context/CollectionContext';
import { ApiState } from '../components/ApiState';
import { useDiscussions } from '../hooks/useDiscussions';
import { useItemPanelParam } from '../hooks/useItemPanelParam';
import { useUrlFilters } from '../hooks/useUrlFilters';
import { topicsCountLabel } from '../lib/feed';
import { communityAuthorOptions } from '../lib/communityAuthors';
import type { SearchFilterField, UrlFilterField } from '../lib/searchFilterConfig';

type DiscussionFilterKey = 'query' | 'game' | 'statusId' | 'authorId';

const DISCUSSION_FILTER_PARAMS: readonly UrlFilterField<DiscussionFilterKey>[] = [
  { key: 'query', param: 'q' },
  { key: 'statusId', param: 'statusId' },
  { key: 'game', param: 'game' },
  { key: 'authorId', param: 'authorId' },
];

/** Community feed with URL-backed search, game filter and a discussion drawer. */
export function DiscussionsPage() {
  const [showOwn, setShowOwn] = useState(false);
  useEffect(() => {
    const change = (event: Event) => setShowOwn(Boolean((event as CustomEvent).detail));
    window.addEventListener('community-own-change', change);
    return () => window.removeEventListener('community-own-change', change);
  }, []);
  const statusField = useStatusFilter('Discussion');
  const { games } = useCollection();
  const gameById = useMemo(() => new Map(games.map((game) => [game.id, game])), [games]);
  const { values, setValue, reset } = useUrlFilters(DISCUSSION_FILTER_PARAMS);
  const location = useLocation();
  const passedGame = (location.state as {discussionGame?: {id?: unknown; title?: unknown}} | null)?.discussionGame;
  const passedTitle = passedGame?.id === values.game && typeof passedGame.title === 'string' ? passedGame.title.trim() : '';
  const knownTitle = gameById.get(values.game)?.title ?? (passedTitle || undefined);
  const loadFilterGame = useCallback(async (signal: AbortSignal) => values.game && !knownTitle ? fetchGameDetail(values.game, signal) : null, [values.game, knownTitle]);
  const filterGame = useApiResource('discussion-filter-game:' + values.game, loadFilterGame, null);
  const filterTitle = knownTitle ?? filterGame.data?.title ?? (filterGame.error ? 'Игра недоступна' : 'Загрузка названия…');
  const fields: readonly SearchFilterField<DiscussionFilterKey>[] = useMemo(() => [{
    id: 'discussionGameFilter', key: 'game', label: 'Игра', placeholder: 'Все игры',
    options: [...games.map((game) => ({ value: game.id, label: game.title })), ...(!gameById.has(values.game) && values.game ? [{value: values.game, label: filterTitle}] : [])],
  }], [games, values.game, knownTitle, filterTitle]);

  const { itemId, openItem, closeItem } = useItemPanelParam();
  const { user, isApiMode } = useAuth();
  const {
    discussions: allDiscussions,
    isLoading,
    isDetailLoading,
    error,
    detailError,
    loadDiscussion,
    reply,
    refresh,
  } = useDiscussions();
  const authors = useMemo(() => communityAuthorOptions(allDiscussions), [allDiscussions]);

  useEffect(() => {
    if (itemId) void loadDiscussion(itemId);
  }, [itemId, loadDiscussion]);

  const discussions = useMemo(() => {
    const query = values.query.trim().toLocaleLowerCase('ru-RU');

    return allDiscussions
      .filter((discussion) => {
        if (values.authorId && discussion.authorId !== values.authorId) return false;
        if (values.statusId && discussion.statusId !== values.statusId) return false;
        if (values.game && discussion.gameId !== values.game) return false;
        if (!query) return true;

        const game = gameById.get(discussion.gameId);

        return [
          discussion.title,
          discussion.excerpt,
          discussion.body,
          discussion.author,
          ...discussion.tags,
          game?.title ?? '',
        ]
          .join(' ')
          .toLocaleLowerCase('ru-RU')
          .includes(query);
      })
      .sort(
        (left, right) =>
          Number(right.pinned) - Number(left.pinned) ||
          Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
      );
  }, [allDiscussions, gameById, values.game, values.query, values.statusId, values.authorId]);

  const selectedDiscussion = itemId
    ? allDiscussions.find((discussion) => discussion.id === itemId) ?? null
    : null;
  const selectedGame = selectedDiscussion
    ? gameById.get(selectedDiscussion.gameId)
    : undefined;

  const handleReset = () => {
    reset();
    closeItem();
  };

  return (
    <>
      <PageHeading
        eyebrow="COMMUNITY / DISCUSSIONS"
        title="Обсуждения"
        description="Темы коллекционеров об изданиях, регионах и поиске дисков для полки."
      />

      <SearchToolbar
        idPrefix="discussion"
        ariaLabel="Поиск по обсуждениям"
        searchPlaceholder="Найти тему, игру или автора"
        query={values.query}
        filterValues={values}
        fields={[...fields, statusField, {
          id: 'discussionAuthorFilter', key: 'authorId', label: 'Автор',
          placeholder: 'Все авторы', options: authors, searchable: true,
        }]}
        resultCountLabel={topicsCountLabel(discussions.length)}
        onQueryChange={(query) => setValue('query', query)}
        onFilterChange={(key, value) => setValue(key, value)}
        actions={<CommunityActions kind="discussions" onPublished={refresh} />}
        onReset={handleReset}
      />

      <div id="community-own-feed" />
      <div hidden={showOwn}>
      <ApiState loading={isLoading} error={error} onRetry={refresh} hasData={allDiscussions.length > 0} />

      {discussions.length === 0 ? (!isLoading && !error &&
        <FeedEmpty
          icon={MessagesSquare}
          title="Обсуждения не найдены"
          description="Попробуйте изменить запрос или сбросить фильтр по игре."
          action={
            <button type="button" className="btn-secondary" onClick={handleReset}>
              Сбросить фильтры
            </button>
          }
        />
      ) : (
        <div className="discussion-grid" aria-busy={isLoading}>
          {discussions.map((discussion) => (
            <DiscussionCard
              key={discussion.id}
              discussion={discussion}
              game={gameById.get(discussion.gameId)}
              onSelect={openItem}
            />
          ))}
        </div>
      )}

      <DiscussionDrawer
        discussion={selectedDiscussion}
        game={selectedGame}
        isApiMode={isApiMode}
        isAuthenticated={Boolean(user)}
        isLoading={isDetailLoading}
        error={detailError}
        onReply={reply}
        onClose={closeItem}
      />
      </div>
    </>
  );
}
