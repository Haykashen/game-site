import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { NotificationPreferencesDto, NotificationType } from '@discvault/shared';
import { errorMessage, fetchNotificationPreferences, updateNotificationPreference } from '../api';
import { PageHeading } from '../components/PageHeading';
import { Button } from '../components/ui/Button';
import { Switch } from '../components/ui/Switch';
import { useAuth } from '../context/AuthContext';
import '../styles/notificationPreferences.css';

function NotificationPreferencesForm() {
  const [data, setData] = useState<NotificationPreferencesDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState<ReadonlySet<NotificationType>>(new Set());
  const [errors, setErrors] = useState<Partial<Record<NotificationType, string>>>({});
  const [saved, setSaved] = useState('');
  const inFlight = useRef(new Set<NotificationType>());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    fetchNotificationPreferences().then(result => { if (active) setData(result); })
      .catch(cause => { if (active) setError(errorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);

  async function save(type: NotificationType, enabled: boolean) {
    if (inFlight.current.has(type)) return;
    inFlight.current.add(type);
    setPending(new Set(inFlight.current)); setErrors(current => ({ ...current, [type]: '' })); setSaved('');
    try {
      const result = await updateNotificationPreference({ type, enabled });
      if (!mounted.current) return;
      setData(current => current ? { ...current, items: current.items.map(item => item.type === result.type ? { ...item, enabled: result.enabled } : item) } : current);
      setSaved('Настройка сохранена');
    } catch (cause) {
      if (mounted.current) setErrors(current => ({ ...current, [type]: errorMessage(cause) }));
    } finally {
      inFlight.current.delete(type);
      if (mounted.current) setPending(new Set(inFlight.current));
    }
  }

  if (loading) return <p role="status">Загружаем настройки уведомлений…</p>;
  if (error) return <div className="panel"><p role="alert">{error}</p><Button onClick={() => setRevision(value => value + 1)}>Повторить</Button></div>;
  if (!data) return null;
  return <div className="notification-preferences">
    <p className="notification-preferences__note">Настройки применяются к новым уведомлениям на сайте. Полученная история сохраняется. Для событий по играм и объявлениям также нужна подписка на них.</p>
    {Object.entries(data.groups).map(([group, label]) => {
      const items = data.items.filter(item => item.group === group);
      if (!items.length) return null;
      return <section className="notification-preferences__group" key={group} aria-labelledby={`notification-group-${group}`}>
        <h2 id={`notification-group-${group}`}>{label}</h2>
        <div className="settings-list">{items.map(item => <div className="settings-row" key={item.type}>
          <div className="settings-copy">
            <p className="settings-title" id={`notification-label-${item.type}`}>{item.label}</p>
            <p className="settings-hint" id={`notification-hint-${item.type}`}>{item.description}</p>
            {errors[item.type] && <p className="notification-preferences__error" role="alert">{errors[item.type]} Попробуйте ещё раз.</p>}
          </div>
          <div className="notification-preferences__control">
            <span className="settings-hint">{pending.has(item.type) ? 'Сохраняем…' : item.enabled ? 'Включено' : 'Выключено'}</span>
            <Switch checked={item.enabled} disabled={pending.has(item.type)} aria-busy={pending.has(item.type)}
              aria-labelledby={`notification-label-${item.type}`} aria-describedby={`notification-hint-${item.type}`}
              onCheckedChange={enabled => void save(item.type, enabled)} />
          </div>
        </div>)}</div>
      </section>;
    })}
    <p className="notification-preferences__status" role="status" aria-live="polite">{saved}</p>
  </div>;
}

export function NotificationSettingsPage() {
  const { user, status } = useAuth();
  return <>
    <PageHeading eyebrow="SETTINGS / NOTIFICATIONS" title="Настройки уведомлений"
      description="Выберите, о каких событиях сообщать. Каждый переключатель сохраняется автоматически."
      action={<Link className="btn-secondary" to="/notifications">Полученные уведомления</Link>} />
    {status === 'checking' ? <p role="status">Проверяем аккаунт…</p> : status !== 'api' ? <p role="alert">Для настройки уведомлений требуется подключение к серверу.</p> : !user ?
      <div className="panel"><p>Войдите, чтобы настроить уведомления своего аккаунта.</p><Link className="btn-primary" to="/account">Войти</Link></div> :
      <NotificationPreferencesForm key={user.id} />}
  </>;
}
