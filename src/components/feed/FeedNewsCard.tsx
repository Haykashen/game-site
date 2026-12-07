import type { FeedNewsSummary } from '@discvault/shared';
import { AuthorRating } from '../ui/AuthorRating';
import { FeedTags } from './FeedTags';
import { CopyLinkButton } from '../ui/CopyLinkButton';
import { NEWS_CATEGORY_META } from '../../lib/news';

export function FeedNewsCard({post, onOpen}: {post: FeedNewsSummary; onOpen: () => void}) {
  const meta = NEWS_CATEGORY_META[post.category], Icon = meta.icon;
  return <article className="showcase-post unified-news" tabIndex={0} aria-label={`Прочитать новость: ${post.title}`}
    onClick={event => {if (event.target instanceof Element && event.target.closest('button,a')) return; const selection = window.getSelection(); if (selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)) return; onOpen();}}
    onKeyDown={event => {if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {event.preventDefault(); onOpen();}}}>
    <header className="showcase-post__header"><span className="showcase-post__avatar" aria-hidden="true"><Icon size={20} /></span><div><AuthorRating name={post.author.displayName} userId={post.author.id} rating={post.author.rating} /><time dateTime={post.publishedAt}>{new Date(post.publishedAt).toLocaleString('ru-RU', {day:'numeric', month:'long', hour:'2-digit', minute:'2-digit'})}</time></div><span className="unified-feed__kind">Новость</span></header>
    <div className="unified-news__body"><span className="feed-chip feed-chip--news"><Icon size={13} />{meta.label}</span><h2>{post.title}</h2><p>{post.excerpt}</p><FeedTags tags={post.tags} /></div>
    <footer className="showcase-post__footer"><button type="button" className="btn-secondary" onClick={onOpen}>Читать полностью</button><CopyLinkButton url={`${typeof window === 'undefined' ? '' : window.location.origin}/feed?news=${encodeURIComponent(post.id)}`} /></footer>
  </article>;
}
