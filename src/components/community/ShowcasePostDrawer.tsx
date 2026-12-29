import { ErrorMessage } from '../ui/Feedback';
import { EyeOff, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CopyShareDto, ShowcaseSocialDto } from '@discvault/shared';
import { useAuth } from '../../context/AuthContext';
import { ModalShell } from '../ui/ModalShell';
import { IconButton } from '../ui/IconButton';
import { AuthorRating } from '../ui/AuthorRating';
import { MarketPhotoGallery } from '../market/MarketPhotoGallery';
import { ShowcaseReactions } from './ShowcaseReactions';
import { ShowcaseDiscussion } from './ShowcaseDiscussion';
import { completenessLabel } from '../../lib/collection';
import { formatMarketCondition } from '../../lib/market';

export function ShowcasePostDrawer({post, onClose, onChange, onUnpublish, busy = false, error}: {post: CopyShareDto | null; onClose: () => void; onChange: (social: ShowcaseSocialDto) => void; onUnpublish: () => void; busy?: boolean; error?: string}) {
  const {user} = useAuth();
  return <ModalShell isOpen={post !== null} onClose={() => {if (!busy) onClose();}} labelledBy="showcase-copy-title">
    {post && <><div className="showcase-publication-heading"><div className="showcase-publication-heading__actions"><ShowcaseReactions post={post} showComments={false} onChange={onChange} />{post.author.id === user?.id && <IconButton label="Снять с публикации" title="Снять с публикации" disabled={busy} onClick={onUnpublish}><EyeOff size={20} /></IconButton>}<IconButton label="Закрыть публикацию" disabled={busy} onClick={onClose}><X size={20} /></IconButton></div>
      <header className="showcase-post__header"><span className="showcase-post__avatar" aria-hidden="true">{post.author.displayName.slice(0,2).toLocaleUpperCase('ru-RU')}</span><div><AuthorRating name={post.author.displayName} userId={post.author.id} rating={post.author.rating} /><time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleString('ru-RU', {day:'numeric', month:'long', hour:'2-digit', minute:'2-digit'})}</time></div></header></div>
      <div className="showcase-publication-layout"><MarketPhotoGallery photos={post.photos} title={post.game.title} expandable /><dl className="showcase-publication-specs">
        <div className="spec-row"><dt>Платформа</dt><dd>{post.edition.platform.replace(/^ps([1-5])$/i, 'PlayStation $1')}</dd></div>
        <div className="spec-row"><dt>Игра</dt><dd><Link className="market-game-link" to={`/games?game=${encodeURIComponent(post.game.id)}&editionId=${encodeURIComponent(post.edition.id)}`}>{post.game.title}</Link></dd></div>
        <div className="spec-row"><dt>Издание</dt><dd>{post.edition.name}</dd></div>
        <div className="spec-row"><dt>Регион</dt><dd>{post.region || 'Не указан'}</dd></div>
        <div className="spec-row"><dt>Состояние</dt><dd className="showcase-publication-specs__condition">{formatMarketCondition(post.condition) || 'Не указано'}</dd></div>
        <div className="spec-row"><dt>Комплектность</dt><dd>{completenessLabel(post.completeness) || 'Не указана'}</dd></div>
      </dl></div><section className="showcase-publication-story"><h2 id="showcase-copy-title">{post.topic || post.game.title}</h2>{post.caption && <p className="showcase-caption">{post.caption}</p>}</section>
      <ShowcaseDiscussion key={post.id} post={post} onChange={onChange} />{error && <ErrorMessage>{error}</ErrorMessage>}</>}
  </ModalShell>;
}
