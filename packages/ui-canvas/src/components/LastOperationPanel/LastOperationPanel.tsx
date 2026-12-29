import { useLastOperation, useLastOperationStore } from '@weasel-js/routing/react';
import type { LastOperation, LastOperationStore } from '@weasel-js/routing';
import { nestPrefValues } from '@weasel-js/prefs';
import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import s from './LastOperationPanel.module.css';

const legacyRuns = new WeakMap<LastOperation, number>();
let nextLegacyRun = 0;

function operationKey(operation: LastOperation): string {
  if (operation.runId !== undefined) return `run:${operation.runId}`;
  let key = legacyRuns.get(operation);
  if (key === undefined) {
    key = ++nextLegacyRun;
    legacyRuns.set(operation, key);
  }
  return `snapshot:${key}`;
}

/** Props for {@link LastOperationPanel}. */
export interface LastOperationPanelProps {
  /** Where the operation comes from. Default: the store of the actions tree in scope. */
  store?: LastOperationStore | null;
  /** The close button's accessible name. Default `'Close'`. */
  closeLabel?: string;
  /** Places the panel; it sets no position of its own. */
  className?: string;
}

/**
 * The last command run that has parameters, titled with its label and holding
 * its parameters at the values it used. Changing one reruns the command in
 * place, still as one undo entry. Renders nothing while there is no such
 * command: any other change to the history, an undo or redo, the close
 * button, or for a gesture's operation a switch to another tool, clears it.
 */
export function LastOperationPanel({ store, closeLabel = 'Close', className }: LastOperationPanelProps) {
  const inScope = useLastOperationStore();
  const source = store === undefined ? inScope : store;
  const op = useLastOperation(source);
  if (!source || !op) return null;
  return (
    <section className={[s.panel, className].filter(Boolean).join(' ')} aria-label={op.label}>
      <header className={s.header}>
        <h2 className={s.title}>{op.label}</h2>
        <Button {...CLOSE_BUTTON_PROPS} aria-label={closeLabel} onClick={() => source.dismiss()} />
      </header>
      <PrefsForm
        key={operationKey(op)}
        schema={op.schema}
        layout="list"
        values={nestPrefValues(op.values)}
        onChange={(path, value) => {
          const current = source.get();
          if (current && (op.runId === undefined ? current === op : current.runId === op.runId)) {
            source.adjust({ [path]: value });
          }
        }}
      />
    </section>
  );
}
