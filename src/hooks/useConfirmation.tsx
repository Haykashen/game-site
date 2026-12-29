import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog } from '../components/ui/Dialog';
import { Button } from '../components/ui/Button';

/** Cancellation, including page unmount, never executes the pending action. */
export function useConfirmation() {
  const [message, setMessage] = useState<string | null>(null);
  const pending = useRef<((accepted: boolean) => void) | null>(null);
  const finish = useCallback((accepted: boolean) => {
    pending.current?.(accepted); pending.current = null; setMessage(null);
  }, []);
  useEffect(() => () => {pending.current?.(false); pending.current = null;}, []);
  const confirm = useCallback((description: string) => new Promise<boolean>(resolve => {
    pending.current?.(false); pending.current = resolve; setMessage(description);
  }), []);
  const confirmation = message === null ? null : <Dialog title="Подтвердите действие" description={message} onCancel={() => finish(false)}>
    <Button autoFocus onClick={() => finish(false)}>Отмена</Button>
    <Button variant="danger" onClick={() => finish(true)}>Подтвердить</Button>
  </Dialog>;
  return {confirm, confirmation};
}
