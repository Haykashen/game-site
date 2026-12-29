import { ErrorMessage } from './ui/Feedback';
import { Textarea as FormTextarea, Select as FormSelect } from './ui/FormControl';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, MessageCircle, Star, XCircle } from 'lucide-react';
import type { DealDto } from '@discvault/shared';
import { createReview, updateDealStatus } from '../api/deals';
import { apiRequest, errorMessage } from '../api/client';
import { AuthorRating } from './ui/AuthorRating';
import { FormField } from './ui/FormField';
import { ReportSection } from './reports/ReportSection';
import { formatPrice } from '../lib/formatPrice';
import { marketListingPath } from '../lib/market';

export function DealCard({deal, userId, onRefresh}: {deal: DealDto; userId: string; onRefresh: () => Promise<void>}) {
  const navigate = useNavigate();
  const [action, setAction] = useState<'complete' | 'cancel' | 'review' | null>(null);
  const [reason, setReason] = useState('');
  const [rating, setRating] = useState('5');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const buyer = deal.buyer.id === userId;
  const peer = buyer ? deal.seller : deal.buyer;
  const exchange = deal.entry.listingType === 'exchange';
  const entryUrl = `${deal.entry.kind === 'auction' ? '/auctions' : marketListingPath(deal.entry.listingType)}?item=${encodeURIComponent(deal.marketEntryId)}`;
  const perform = async (work: () => Promise<void>) => {setBusy(true); setError(''); try {await work();} catch (cause) {setError(errorMessage(cause));} finally {setBusy(false);}};
  const choose = (next: typeof action) => {setError(''); setAction(action === next ? null : next);};
  return <article className="panel deal-card" id={`deal-${deal.id}`}>
    <div className="deal-card__head"><div><small>{exchange ? 'Обмен' : buyer ? 'Покупка' : 'Продажа'}{deal.entry.kind === 'auction' ? ' · Аукцион' : ''}</small><h3><Link to={entryUrl}>{deal.entry.title}</Link></h3></div><span className={`meta-chip deal-row__status--${deal.status}`}>{deal.status === 'completed' ? 'Завершена' : deal.status === 'cancelled' ? 'Отменена' : 'В процессе'}</span></div>
    <div className="deal-card__details"><AuthorRating name={peer.displayName} userId={peer.id} rating={peer.rating} /><strong>{exchange ? 'Обмен по договорённости' : formatPrice(deal.amount)}</strong></div>
    <p className="panel-hint">Создана {new Date(deal.createdAt).toLocaleString('ru-RU')}</p>
    <p className="deal-card__next">{deal.status === 'pending' ? buyer ? exchange ? 'Обсудите обмен в чате. Подтвердите результат, когда получите предмет.' : 'Обсудите условия в чате. Подтвердите получение, когда предмет будет у вас.' : 'Обсудите условия в чате. Завершение ожидает подтверждения получателя.' : deal.status === 'completed' ? `Получение подтверждено ${deal.completedAt ? new Date(deal.completedAt).toLocaleString('ru-RU') : ''}. ${deal.canReview ? 'Теперь можно оставить отзыв.' : 'Ваш отзыв сохранён.'}` : 'Сделка отменена. Она останется в истории; отзывы по ней недоступны.'}</p>
    {deal.status === 'cancelled' && <p className="panel-hint">{deal.cancelledById ? deal.cancelledById === userId ? 'Отменили вы' : 'Отменил контрагент' : 'Отмена'}{deal.cancelledAt ? ` · ${new Date(deal.cancelledAt).toLocaleString('ru-RU')}` : ''}. Причина: {deal.cancellationReason ?? 'Не указана (старая запись)'}.</p>}
    <div className="deal-card__actions"><button className="btn-secondary" disabled={busy} onClick={() => void perform(async () => {const chat = await apiRequest<{id: string}>(`/api/v1/deals/${deal.id}/chat`, {method: 'POST'}); navigate(`/chats?chat=${chat.id}`);})}><MessageCircle size={16} />Открыть чат</button>
      {deal.canComplete && <button className="btn-primary" disabled={busy} onClick={() => choose('complete')}><CheckCircle2 size={16} />Подтвердить получение</button>}
      {deal.canCancel && <button className="btn-secondary" disabled={busy} onClick={() => choose('cancel')}><XCircle size={16} />Отменить сделку</button>}
      {deal.canReview && <button className="btn-secondary" disabled={busy} onClick={() => choose('review')}><Star size={16} />Оставить отзыв</button>}
    </div>
    {action === 'complete' && <div className="deal-card__form"><strong>Вы получили предмет и готовы завершить сделку?</strong><p>Это откроет отзывы обеим сторонам. Отменить завершённую сделку самостоятельно нельзя.</p><div className="deal-card__actions"><button className="btn-primary" disabled={busy} onClick={() => void perform(async () => {await updateDealStatus(deal.id, 'completed'); setAction(null); await onRefresh();})}>Да, предмет получен</button><button className="btn-secondary" disabled={busy} onClick={() => setAction(null)}>Назад</button></div></div>}
    {action === 'cancel' && <form className="deal-card__form" onSubmit={event => {event.preventDefault(); void perform(async () => {await updateDealStatus(deal.id, 'cancelled', reason); setAction(null); await onRefresh();});}}><FormField id={`cancel-${deal.id}`} label="Причина отмены"><FormTextarea id={`cancel-${deal.id}`} required minLength={3} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></FormField><p>Объявление не вернётся в публикацию автоматически. Его владелец сможет вернуть его сам; завершённый аукцион нужно разместить заново.</p><div className="deal-card__actions"><button className="btn-secondary" disabled={busy}>Подтвердить отмену</button><button type="button" className="btn-secondary" disabled={busy} onClick={() => setAction(null)}>Назад</button></div></form>}
    {action === 'review' && <form className="deal-card__form" onSubmit={event => {event.preventDefault(); void perform(async () => {await createReview(deal.id, {rating: Number(rating), text}); setAction(null); await onRefresh();});}}><FormField id={`rating-${deal.id}`} label="Оценка"><FormSelect id={`rating-${deal.id}`} value={rating} onChange={event => setRating(event.target.value)}>{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} из 5</option>)}</FormSelect></FormField><FormField id={`review-${deal.id}`} label="Отзыв"><FormTextarea id={`review-${deal.id}`} maxLength={1000} value={text} onChange={event => setText(event.target.value)} /></FormField><button className="btn-primary" disabled={busy}>Опубликовать отзыв</button></form>}
    {!!deal.reviews.length && <div className="deal-card__reviews">{deal.reviews.map(review => <p key={review.id}><Star size={14} />{review.rating}/5 · {review.author.displayName}: {review.text || 'Без комментария'}</p>)}</div>}
    <ReportSection targetType="user" targetId={peer.id} targetLabel={`Участник сделки: ${peer.displayName}`} showLabel />
    {error && <ErrorMessage>{error}</ErrorMessage>}
  </article>;
}
