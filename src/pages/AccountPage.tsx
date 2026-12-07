import {
  LogIn,
  LogOut,
  RefreshCw,
  Star,
  UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  errorMessage,
} from '../api';
import { PageHeading } from '../components/PageHeading';
import { FormField } from '../components/ui/FormField';
import { SpecRow } from '../components/ui/SpecRow';
import { useAuth } from '../context/AuthContext';

type AuthMode = 'login' | 'register';

function formatMemberSince(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** Account, API session and deal history. */
export function AccountPage() {
  const {
    status,
    user,
    login,
    register,
    logout,
    updateProfile,
    refresh,
  } = useAuth();
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);


  useEffect(() => {
    if (!user) {

      return;
    }

    setProfileName(user.displayName);
    setProfilePhone(user.phone ?? '');
    setProfileCity(user.city ?? '');
  }, [user]);

  const handleAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError('');
    setIsAuthenticating(true);

    try {
      if (authMode === 'login') {
        await login({ email: email.trim(), password });
      } else {
        await register({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
        });
      }

      setPassword('');
    } catch (authFailure) {
      setAuthError(errorMessage(authFailure));
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleProfileSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;

    setProfileError('');
    setProfileMessage('');
    setIsSavingProfile(true);

    try {
      await updateProfile({
        displayName: profileName.trim(),
        phone: profilePhone.trim() || null,
        city: profileCity.trim() || null,
      });
      setProfileMessage('Профиль сохранён.');
    } catch (profileFailure) {
      setProfileError(errorMessage(profileFailure));
    } finally {
      setIsSavingProfile(false);
    }
  };


  return (
    <>
      <PageHeading
        eyebrow="ACCOUNT / PROFILE"
        title="Аккаунт"
        description="Профиль коллекционера, рейтинг и отзывы. Оплата и доставка по сделкам происходят вне сайта."
      />

      {status === 'checking' && (
        <div className="panel account-notice">
          <div>
            <strong>Проверяем сервер</strong>
            <p>Подключаемся к API и восстанавливаем сессию.</p>
          </div>
        </div>
      )}

      {status === 'offline' && (
        <>
          <div className="panel account-notice">
            <div>
              <strong>API недоступен</strong>
              <p>
                Не удалось подключиться к серверу. Коллекция, объявления и аккаунты доступны после восстановления соединения.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void refresh()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Проверить снова
            </button>
          </div>
        </>
      )}

      {status === 'api' && !user && (
        <div className="panel account-auth">
          <div className="account-auth__tabs" role="tablist" aria-label="Вход или регистрация">
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              className={`account-auth__tab${authMode === 'login' ? ' is-active' : ''}`}
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
            >
              Вход
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              className={`account-auth__tab${authMode === 'register' ? ' is-active' : ''}`}
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
            >
              Регистрация
            </button>
          </div>

          <form className="market-form account-form" onSubmit={handleAuth}>
            {authMode === 'register' && (
              <FormField id="accountDisplayName" label="Отображаемое имя">
                <input
                  id="accountDisplayName"
                  className="form-control"
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  autoComplete="nickname"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </FormField>
            )}

            <FormField id="accountEmail" label="Email">
              <input
                id="accountEmail"
                className="form-control"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </FormField>

            <FormField id="accountPassword" label="Пароль">
              <input
                id="accountPassword"
                className="form-control"
                type="password"
                required
                minLength={authMode === 'register' ? 8 : 1}
                maxLength={128}
                autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </FormField>

            {authError && (
              <p className="market-form__error" role="alert">
                {authError}
              </p>
            )}

            <div className="market-form__actions">
              <button
                type="submit"
                className="market-form__submit"
                disabled={isAuthenticating}
              >
                <LogIn size={15} aria-hidden="true" />
                {isAuthenticating
                  ? 'Подключаемся…'
                  : authMode === 'login'
                    ? 'Войти'
                    : 'Создать аккаунт'}
              </button>
            </div>
          </form>
        </div>
      )}

      {status === 'api' && user && (
        <>
          <div className="panel profile-panel">
            <div className="profile-head">
              {user.avatarUrl ? (
                <img className="profile-avatar" src={user.avatarUrl} alt="" />
              ) : (
                <div className="profile-avatar">
                  <UserRound size={28} aria-hidden="true" />
                </div>
              )}
              <div className="profile-meta">
                <p className="profile-name">{user.displayName}</p>
                <p className="profile-sub">
                  {user.email ?? 'email скрыт'} · на сайте с{' '}
                  {formatMemberSince(user.createdAt)}
                </p>
              </div>
              <span className="profile-rating">
                <Star size={14} aria-hidden="true" />
                {user.rating === null
                  ? 'Нет рейтинга'
                  : `${user.rating.toFixed(1)} · ${user.reviewCount}`}
              </span>
            </div>

            <div className="profile-columns">
              <div className="spec-box">
                <h4>Профиль</h4>
                <SpecRow label="Имя" value={user.displayName} />
                <SpecRow label="Город" value={user.city ?? '—'} />
                <SpecRow label="Телефон" value={user.phone ?? '—'} />
              </div>
              <div className="spec-box">
                <h4>Статистика</h4>
                <SpecRow label="Рейтинг" value={user.rating === null ? '—' : `${user.rating.toFixed(1)}/5`} />
                <SpecRow label="Отзывы" value={String(user.reviewCount)} />
                <SpecRow label="Сделки" value={String(user.dealsCompleted)} />
              </div>
            </div>

            <div className="profile-actions">
              <Link className="btn-secondary" to={`/users/${encodeURIComponent(user.id)}`}>Публичный профиль</Link>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void refresh()}
              >
                <RefreshCw size={15} aria-hidden="true" />
                Обновить
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void logout()}
              >
                <LogOut size={15} aria-hidden="true" />
                Выйти
              </button>
            </div>

            <form className="market-form account-form" onSubmit={handleProfileSave}>
              <div className="market-form__grid">
                <FormField id="profileName" label="Отображаемое имя">
                  <input
                    id="profileName"
                    className="form-control"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={profileName}
                    onChange={(event) => setProfileName(event.target.value)}
                  />
                </FormField>
                <FormField id="profilePhone" label="Телефон">
                  <input
                    id="profilePhone"
                    className="form-control"
                    type="tel"
                    maxLength={30}
                    value={profilePhone}
                    onChange={(event) => setProfilePhone(event.target.value)}
                  />
                </FormField>
                <FormField id="profileCity" label="Город">
                  <input
                    id="profileCity"
                    className="form-control"
                    type="text"
                    maxLength={80}
                    value={profileCity}
                    onChange={(event) => setProfileCity(event.target.value)}
                  />
                </FormField>
              </div>

              {profileError && (
                <p className="market-form__error" role="alert">
                  {profileError}
                </p>
              )}
              {profileMessage && (
                <p className="market-form__hint">{profileMessage}</p>
              )}

              <div className="market-form__actions">
                <button
                  type="submit"
                  className="market-form__submit"
                  disabled={isSavingProfile}
                >
                  {isSavingProfile ? 'Сохраняем…' : 'Сохранить профиль'}
                </button>
              </div>
            </form>
          </div>

          <div className="panel account-deals-panel"><h3 className="panel-title">Сделки</h3><p className="panel-hint">Переписка, подтверждение получения и отзывы доступны в отдельном разделе.</p><Link className="btn-primary" to="/deals">Перейти к сделкам</Link></div>
        </>
      )}
    </>
  );
}
