import { defaultToastQueue, toast } from '@weasel-js/ui/components/Toast';

/** The toast a {@link sessionSaveReporter} raises: its id, and what it says. */
export interface SessionSaveNotice {
  id: string;
  title: string;
  description: string;
}

/**
 * The notice each toast id stands raised with, shared by every reporter: the toast is one by its id on the one
 * queue, so whether it is up is a fact about the id, not about the reporter that raised it.
 */
const raised = new Map<string, SessionSaveNotice>();

/**
 * A reporter for each save of a document to the browser's store, to pass as `onSaved`. The first
 * failure of a run raises `notice` as a toast that stays up; the next save that lands takes it down.
 * Reporters naming one toast id share that state, so a save through either takes the toast down, and
 * a failure through either raises it again, in the words of the reporter that failed. A repeated
 * failure in the same words raises nothing more.
 */
export function sessionSaveReporter(notice: SessionSaveNotice): (saved: boolean) => void {
  return (saved) => {
    const up = raised.get(notice.id);
    if (saved) {
      if (up === undefined) return;
      raised.delete(notice.id);
      defaultToastQueue.dismiss(notice.id);
      return;
    }
    if (up !== undefined && up.title === notice.title && up.description === notice.description) return;
    raised.set(notice.id, notice);
    toast.danger(notice.title, { id: notice.id, description: notice.description, ttlMs: null });
  };
}
