import { Dialog } from './Dialog';
import { Button } from './Button';
interface Props {busy: boolean; error?: string | undefined; onSave: () => void; onDiscard: () => void; onContinue: () => void}
export function UnsavedChangesDialog({busy, error, onSave, onDiscard, onContinue}: Props) {
  return <Dialog title="Сохранить изменения?" description="Вы изменили данные экземпляра. Сохранить их перед выходом из режима редактирования?" busy={busy} onCancel={onContinue} error={error}>
    <Button autoFocus disabled={busy} onClick={onContinue}>Продолжить редактирование</Button>
    <Button disabled={busy} onClick={onDiscard}>Не сохранять</Button>
    <Button variant="brand" disabled={busy} onClick={onSave}>{busy ? 'Сохраняем…' : 'Сохранить'}</Button>
  </Dialog>;
}
