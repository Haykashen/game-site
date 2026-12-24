import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

interface HeaderToolbarContextValue {
  target: HTMLDivElement | null;
  setTarget: (target: HTMLDivElement | null) => void;
}

const Context = createContext<HeaderToolbarContextValue | null>(null);

/** Pages keep ownership of their search state while rendering controls in the shell. */
export function HeaderToolbarProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const value = useMemo(() => ({ target, setTarget }), [target]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useHeaderToolbar = () => useContext(Context);
