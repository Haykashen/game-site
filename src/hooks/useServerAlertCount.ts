import { createContext, createElement, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

const ServerAlertsContext = createContext(0);
export const useServerAlertCount = () => useContext(ServerAlertsContext);
export function ServerAlertsProvider({children}: {children: ReactNode}) {
  return createElement(ServerAlertsContext.Provider, {value: useLiveServerAlertCount()}, children);
}
function useLiveServerAlertCount() {
  const {user, isAdmin, status} = useAuth();
  const identity = user?.id ?? '';
  const [value, setValue] = useState({identity: '', count: 0});
  useEffect(() => {
    if (!isAdmin || status !== 'api') return;
    const controller = new AbortController();
    let busy = false;
    const refresh = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        const result = await apiRequest<{count: number}>('/api/v1/admin/server/alerts-count', {signal: controller.signal});
        if (!controller.signal.aborted) setValue({identity, count: result.count});
      } catch { /* Keep last count during a temporary connection failure. */ }
      finally {busy = false;}
    };
    const update = () => {void refresh();};
    update();
    const timer = window.setInterval(update, 60_000);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {controller.abort(); window.clearInterval(timer); window.removeEventListener('focus', update); document.removeEventListener('visibilitychange', update);};
  }, [identity, isAdmin, status]);
  return isAdmin && status === 'api' && value.identity === identity ? value.count : 0;
}
