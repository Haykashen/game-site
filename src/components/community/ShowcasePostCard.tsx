import { Gamepad2 } from 'lucide-react';
import type { CopyShareDto, ShowcaseSocialDto } from '@discvault/shared';
import { AuthorRating } from '../ui/AuthorRating';
import { PhotoPreviewGallery } from '../ui/PhotoPreviewGallery';
import { PlatformBadge } from '../ui/PlatformBadge';
import { CopyLinkButton } from '../ui/CopyLinkButton';
import { ShowcaseReactions } from './ShowcaseReactions';
import { completenessLabel } from '../../lib/collection';
import { formatMarketCondition } from '../../lib/market';

export function ShowcasePostCard({post, onOpen, onSocialChange, sharePath = '/community/showcase'}: {post: CopyShareDto; onOpen: () => void; onSocialChange: (social: ShowcaseSocialDto) => void; sharePath?: string}) {
  return <article className="showcase-post" tabIndex={0} aria-label={`Открыть экземпляр: ${post.game.title}`}
    onClick={event => {
      if (event.target instanceof Element && event.target.closest('button,a,input,select,textarea,[role="button"]')) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)) return;
      onOpen();
    }}
    onKeyDown={event => {if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {event.preventDefault(); onOpen();}}}>
    <header className="showcase-post__header"><span className="showcase-post__avatar" aria-hidden="true">{post.author.displayName.slice(0,2).toLocaleUpperCase('ru-RU')}</span><div><AuthorRating name={post.author.displayName} userId={post.author.id} rating={post.author.rating} /><time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleString('ru-RU', {day:'numeric', month:'long', hour:'2-digit', minute:'2-digit'})}</time></div><span className="unified-feed__kind">Коллекция</span></header>
    <div className="showcase-post__story"><h2>{post.topic || post.game.title}</h2>{post.caption && <p>{post.caption}</p>}</div>
    <div className="showcase-post__media"><PhotoPreviewGallery photos={post.photos} title={post.game.title} /><div className="card-platforms"><PlatformBadge platform={post.edition.platform} /></div></div>
    <div className="showcase-post__passport"><strong><Gamepad2 size={16} aria-hidden="true" />{post.game.title} · {post.edition.name}</strong><div><span className="edition-chip">{post.region || 'Регион не указан'}</span><span className="edition-chip">{completenessLabel(post.completeness) || 'Комплектность не указана'}</span><span className="edition-chip showcase-post__condition">{formatMarketCondition(post.condition) || 'Состояние не указано'}</span></div></div>
    <footer className="showcase-post__footer"><ShowcaseReactions post={post} onChange={onSocialChange} onComments={onOpen} /><CopyLinkButton className="showcase-post__share" url={`${typeof window === 'undefined' ? '' : window.location.origin}${sharePath}?post=${encodeURIComponent(post.id)}`} /></footer>
  </article>;
}
