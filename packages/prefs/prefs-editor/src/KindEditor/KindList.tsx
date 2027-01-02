import { ItemList } from '@weasel-js/ui';
import type { KindChoice } from '@weasel-js/prefs/edit';
import { PaneHeader } from '../PrefSchemaEditor/PaneHeader';
import s from './KindEditor.module.css';

/** The kinds to pick the sample from, in runs under their headings; a run with nothing in it is left out. */
export function KindList({ runs, selected, onSelect }: {
  runs: ReadonlyArray<{ title: string; choices: readonly KindChoice[] }>;
  /** The picker value of the kind shown. */
  selected: string;
  onSelect(choice: string): void;
}) {
  return (
    <section className={s.kindList} aria-label="Kinds">
      <PaneHeader title="Kinds" />
      <div className={s.kindRuns}>
        {runs.filter((run) => run.choices.length > 0).map((run) => (
          <div key={run.title} className={s.kindRun}>
            <h4 className={s.runTitle}>{run.title}</h4>
            <ItemList selectionMode="single" containerProps={{ 'aria-label': run.title }}
              rows={run.choices.map((c) => ({ id: c.value, label: c.label, selected: c.value === selected }))}
              onAction={(id) => onSelect(id)} />
          </div>
        ))}
      </div>
    </section>
  );
}
