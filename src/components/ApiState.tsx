import { useAuth } from '../context/AuthContext';
import { LoadingState } from './LoadingState';
import { ErrorMessage } from './ui/Feedback';

/** Refresh keeps existing content visible; errors remain actionable during a retry. */
export function ApiState({loading, error, onRetry, hasData = false}: {
  loading: boolean; error: string | null; onRetry: () => Promise<unknown>; hasData?: boolean;
}) {
  const {status, refresh} = useAuth();
  if (error) return <ErrorMessage onRetry={loading ? undefined : () => {void (status === 'api' ? onRetry() : refresh());}}>
    {error}{hasData && <p>Показаны последние полученные данные.</p>}
    {loading && <LoadingState variant="inline" message="Повторяем запрос…" />}
  </ErrorMessage>;
  if (!loading) return null;
  return <LoadingState variant={hasData ? 'inline' : 'panel'} {...(hasData ? {className: 'api-state--refresh'} : {})}
    message={hasData ? 'Обновляем данные…' : 'Загружаем данные…'} />;
}
