import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

interface HeaderToolbarContextValue {
  /** Connect page-owned search controls; the returned function releases this registration. */
  register: (content: ReactNode) => () => void;
}

const Context = createContext<HeaderToolbarContextValue | null>(null);
const ContentContext = createContext<ReactNode>(null);
export const HeaderToolbarDisplayContext = createContext(false);

/** Separate registration from content so header updates do not rerender their owning page. */
export function HeaderToolbarProvider({ children, routeKey }: { children: ReactNode; routeKey: string }) {
  const [toolbar, setToolbar] = useState<{ routeKey: string; token: symbol; content: ReactNode } | null>(null);
  const register = useCallback((content: ReactNode) => {
    const token = Symbol('header-toolbar');
    setToolbar({ routeKey, token, content });
    return () => setToolbar(current => current?.token === token ? null : current);
  }, [routeKey]);
  const value = useMemo(() => ({ register }), [register]);
  const content = toolbar?.routeKey === routeKey ? toolbar.content : null;
  return <Context.Provider value={value}>
    <ContentContext.Provider value={content}>{children}</ContentContext.Provider>
  </Context.Provider>;
}
export const useHeaderToolbar = () => useContext(Context);
export const useHeaderToolbarContent = () => useContext(ContentContext);
export const useInHeaderToolbar = () => useContext(HeaderToolbarDisplayContext);
