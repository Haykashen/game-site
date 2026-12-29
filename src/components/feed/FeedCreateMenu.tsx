import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Images, Newspaper, Plus } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export function FeedCreateMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEscapeKey(() => { setOpen(false); trigger.current?.focus(); }, open);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);
  return <div className="unified-feed__create-menu" ref={root} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
  }}>
    <button ref={trigger} type="button" className="btn-primary" aria-expanded={open} aria-controls={open ? 'feed-create-options' : undefined} onClick={() => setOpen(value => !value)}><Plus size={18} />Добавить<ChevronDown size={16} /></button>
    {open && <div id="feed-create-options" className="filter-popover unified-feed__create-options" aria-label="Что создать">
      <Link className="filter-option" to="/feed?type=news&compose=1&create=news" onClick={() => setOpen(false)}><Newspaper size={18} />Новость</Link>
      <Link className="filter-option" to="/feed?type=showcase&compose=1&create=showcase" onClick={() => setOpen(false)}><Images size={18} />Публикацию коллекции</Link>
    </div>}
  </div>;
}
