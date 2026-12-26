import type { History } from './historyTypes';
import type { Journal } from './journal';

/** A journal's methods over its own entries, which `inner` holds: those that change them ask `requireActive` first,
 *  and `dropRedo`, which applies nothing, asks only `requireOpen`. */
export function entryMethods(inner: History, requireActive: () => void, requireOpen: () => void): Pick<
  Journal, 'applyOps' | 'recordEntry' | 'undo' | 'redo' | 'dropRedo' | 'canUndo' | 'canRedo' | 'entries' | 'seal' | 'observe'
> {
  return {
    applyOps(ops, label) {
      requireActive();
      inner.applyOps(ops, label);
    },
    recordEntry(ops, label, options) {
      requireActive();
      inner.recordEntry(ops, label, options);
    },
    undo() {
      requireActive();
      inner.undo();
    },
    redo() {
      requireActive();
      inner.redo();
    },
    dropRedo() {
      requireOpen();
      inner.dropRedo();
    },
    canUndo: () => inner.canUndo(),
    canRedo: () => inner.canRedo(),
    entries: () => inner.entries(),
    seal: () => inner.seal(),
    observe: (listener) => inner.observe(listener),
  };
}
