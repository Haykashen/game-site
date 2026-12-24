import { useMemo, useState } from 'react';
import type { ComboboxOption } from './Combobox';
import { Combobox } from './Combobox';

interface Props {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  options: readonly ComboboxOption[];
  onChange: (value: string) => void;
}

/** Searchable single-value filter using the shared game-series listbox. */
export function SearchableFilter({ id, label, placeholder, value, options, onChange }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const visible = useMemo(() => {
    const search = query.trim().toLocaleLowerCase('ru-RU');
    return [
      { value: '', label: placeholder },
      ...options.filter(option => option.label.toLocaleLowerCase('ru-RU').includes(search)),
    ];
  }, [options, placeholder, query]);
  const selected = options.find(option => option.value === value);
  const close = () => { setOpen(false); setQuery(''); };

  return (
    <div className="filter-field">
      <label className="filter-field__label" htmlFor={id}>{label}</label>
      <Combobox id={id} value={open ? query : selected?.label ?? value}
        options={visible} selectedValues={[value]} label={label} placeholder={placeholder}
        emptyText="Ничего не найдено" open={open}
        onOpen={() => { setOpen(true); setQuery(''); }} onClose={close}
        onQueryChange={text => { setQuery(text); setOpen(true); }}
        onSelect={option => { onChange(option.value); close(); }} />
    </div>
  );
}
