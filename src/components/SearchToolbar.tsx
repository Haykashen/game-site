import { useBrowseState } from '../hooks/useBrowseState';
import { Filter, FilterX, Search, X } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useHeaderToolbar } from '../context/HeaderToolbarContext';
import { cx } from '../lib/cx';
import type { SearchFilterField } from '../lib/searchFilterConfig';
import { FilterDropdown } from './ui/FilterDropdown';
import { SearchableFilter } from './ui/SearchableFilter';
import { IconButton } from './ui/IconButton';

interface ActiveFilter {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly onClear: () => void;
}

interface SearchToolbarProps<Key extends string> {
  /** Prefix for the search input id, e.g. `catalog` or `auction`. */
  idPrefix: string;
  ariaLabel: string;
  searchPlaceholder: string;
  query: string;
  filterValues: Readonly<Record<Key, string>>;
  fields: readonly SearchFilterField<Key>[];
  resultCountLabel: string;
  onQueryChange: (query: string) => void;
  onFilterChange: (key: Key, value: string) => void;
  onReset: () => void;
  /** Extra controls rendered before the filter buttons. */
  leadingActions?: ReactNode;
  /** Extra controls rendered after the filter buttons, e.g. page-specific actions. */
  actions?: ReactNode;
  /** Optional helper line shown under the search row. */
  hint?: string;
  /** Fields already rendered in leadingActions; retain their chips and reset behavior. */
  inlineFilterKeys?: readonly Key[];
  /** Hide the filter action independently of search and add actions. */
  showFilters?: boolean;
}

/** Page-owned search configuration. In AppShell, TopBar renders these controls;
 * outside the shell the same component renders a standalone toolbar. */
export function SearchToolbar<Key extends string>({
  idPrefix,
  ariaLabel,
  searchPlaceholder,
  query,
  filterValues,
  fields,
  resultCountLabel,
  onQueryChange,
  onFilterChange,
  onReset,
  leadingActions,
  actions,
  hint,
  inlineFilterKeys = [],
  showFilters = fields.some(field => !inlineFilterKeys.includes(field.key)),
}: SearchToolbarProps<Key>) {
  const header = useHeaderToolbar();
  const inHeader = Boolean(header);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isFiltersOpen, setIsFiltersOpen] = useBrowseState(`${idPrefix}:filters-open`, false);
  const activeFilters: ActiveFilter[] = [];

  if (query) {
    activeFilters.push({
      key: 'query',
      label: 'Поиск',
      value: query,
      onClear: () => onQueryChange(''),
    });
  }

  for (const field of fields) {
    const value = filterValues[field.key];

    if (!value) continue;

    const optionLabel = field.options.find((option) => option.value === value)?.label ?? value;

    activeFilters.push({
      key: field.key,
      label: field.label,
      value: optionLabel,
      onClear: () => onFilterChange(field.key, ''),
    });
  }

  const activeFilterCount = fields.reduce(
    (count, field) => count + (filterValues[field.key] ? 1 : 0),
    0,
  );
  const hasFilters = activeFilters.length > 0;
  const searchId = `${idPrefix}Search`;
  const filtersId = `${idPrefix}Filters`;

  const controls = (
    <section
      className={cx(
        'catalog-toolbar',
        'page-controls',
        Boolean(actions || leadingActions) && 'catalog-toolbar--with-actions',
      )}
      aria-label={ariaLabel}
    >
      <div className="catalog-toolbar__top">
        <div className="catalog-search">
          <Search size={19} aria-hidden="true" />
          <input
            ref={searchRef}
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
          {query && (
            <IconButton size="xs" variant="ghost"
              className="search-clear"
              label="Очистить поиск"
              onClick={() => {
                onQueryChange('');
                searchRef.current?.focus();
              }}
            >
              <X size={15} aria-hidden="true" />
            </IconButton>
          )}
        </div>

        <div className="catalog-toolbar__meta">
          {!inHeader && resultCountLabel && <span className="catalog-results" aria-live="polite" aria-atomic="true">
            {resultCountLabel}
          </span>}
          <div className="catalog-toolbar__actions">
            {leadingActions}
            {showFilters && <IconButton
              size={inHeader ? 'md' : 'lg'}
              className={cx(
                'filter-icon-btn',
                'filter-toggle',
                isFiltersOpen && 'is-open',
              )}
              aria-expanded={isFiltersOpen}
              aria-controls={filtersId}
              label={isFiltersOpen ? 'Скрыть фильтры' : 'Показать фильтры'}
              title={isFiltersOpen ? 'Скрыть фильтры' : 'Показать фильтры'}
              onClick={() => setIsFiltersOpen((isOpen) => !isOpen)}
            >
              <Filter size={17} aria-hidden="true" />
              {activeFilterCount > 0 && (
                <span className="filter-toggle__count" aria-hidden="true">
                  {activeFilterCount}
                </span>
              )}
            </IconButton>}
            {!inHeader && <IconButton
              size="lg"
              className="filter-icon-btn filter-reset"
              onClick={onReset}
              disabled={!hasFilters}
              label="Сбросить фильтры"
              title="Сбросить фильтры"
            >
              <FilterX size={17} aria-hidden="true" />
            </IconButton>}
            {actions}
          </div>
        </div>
      </div>

      {!inHeader && hint && <p className="catalog-toolbar__hint">{hint}</p>}

      {showFilters && isFiltersOpen && (
        <div className="catalog-filters" id={filtersId}>
          {fields.filter(field => !inlineFilterKeys.includes(field.key)).map((field) => {
            const FilterControl = field.searchable ? SearchableFilter : FilterDropdown;
            return <FilterControl
              key={field.id}
              id={field.id}
              label={field.label}
              placeholder={field.placeholder}
              value={filterValues[field.key]}
              options={field.options}
              onChange={(value) => onFilterChange(field.key, value)}
            />;
          })}
        </div>
      )}

      {activeFilters.length > 0 && (
        <div className="filter-chips" role="group" aria-label="Активные фильтры">
          {activeFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              className="filter-chip"
              aria-label={`Убрать фильтр «${filter.label}»: ${filter.value}`}
              onClick={filter.onClear}
            >
              <span className="filter-chip__key">{filter.label}</span>
              <span className="filter-chip__value">{filter.value}</span>
              <X size={13} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
  useLayoutEffect(() => header?.register(controls), [header, controls]);
  if (!inHeader) return controls;

  return (
    <>
      {(resultCountLabel || hint) && (
        <div className="page-search-summary">
          {resultCountLabel && (
            <span className="catalog-results" aria-live="polite" aria-atomic="true">
              {resultCountLabel}
            </span>
          )}
          {hint && <p className="catalog-toolbar__hint">{hint}</p>}
        </div>
      )}
    </>
  );
}
