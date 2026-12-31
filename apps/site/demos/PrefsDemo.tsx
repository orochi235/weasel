import { pref, prefLeaves, prefValueAt } from '@weasel-js/prefs';
import { usePrefsState, usePrefsStore } from '@weasel-js/prefs/react';
import { localStorageAdapter } from '@weasel-js/storage';
import { Button } from '@weasel-js/ui/components/Button';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import s from './PrefsDemo.module.css';

const GRID_ON = { path: 'grid.visible' };

const SCHEMA = pref.group('Preferences', {
  grid: pref.group('Grid', {
    visible: pref.boolean('Show grid', true, { control: 'switch' }),
    size: pref.number('Cell size', 16, { min: 4, max: 64, step: 4, control: 'slider', enableIf: GRID_ON }),
    style: pref.enum('Style', 'lines', ['lines', 'dots'], { control: 'toggle', enableIf: GRID_ON }),
    color: pref.color('Color', '#4a90d9', { showIf: GRID_ON }),
  }),
});

const PATHS = [...prefLeaves(SCHEMA).keys()];

export function PrefsDemo() {
  const store = usePrefsStore(SCHEMA, { storage: localStorageAdapter, prefix: 'weasel-demo-prefs.' });
  const { form, values, unset, stored, set, reset } = usePrefsState(store);

  return (
    <div className={s.demo}>
      <PrefsForm layout="list" {...form} />
      <div className={s.side}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>path</th>
              <th>values()</th>
              <th>stored()</th>
            </tr>
          </thead>
          <tbody>
            {PATHS.map((path) => (
              <tr key={path}>
                <td className={s.path}>{path}</td>
                <td>{JSON.stringify(prefValueAt(values, path))}</td>
                <td className={unset.has(path) ? s.unset : undefined}>
                  {unset.has(path) ? 'unset' : JSON.stringify(prefValueAt(stored, path))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={s.actions}>
          {/* Past the leaf's `max`: the record keeps 500 and every read clamps it. */}
          <Button onClick={() => set('grid.size', 500)}>Store size 500</Button>
          <Button onClick={() => reset()}>Reset</Button>
        </div>
      </div>
    </div>
  );
}
