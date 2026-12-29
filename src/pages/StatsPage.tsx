import { Link } from 'react-router-dom';
import { PageHeading } from '../components/PageHeading';
import { CollectionMonthlyCharts } from '../components/collection/CollectionAnalytics';
import { useCollectionStats } from '../hooks/useCollectionStats';
import { useAuth } from '../context/AuthContext';
import { ApiState } from '../components/ApiState';

export function StatsPage() {
  const {user} = useAuth();
  const stats = useCollectionStats();
  return <>
    <PageHeading eyebrow="SHELF / ANALYTICS" title="Статистика" description="Покупки и пополнения вашей коллекции по месяцам."/>
    {!user ? <div className="panel account-notice"><p>Войдите, чтобы увидеть статистику своей коллекции.</p><Link className="btn-secondary" to="/account">Войти</Link></div> : <>
      <ApiState loading={stats.isLoading} error={stats.error} onRetry={stats.refresh} hasData={Boolean(stats.data)}/>
      {stats.data && <CollectionMonthlyCharts stats={stats.data}/>}
    </>}
  </>;
}
