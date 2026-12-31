import { useState } from 'react';
import { pref, prefLeaves, type PrefGroup } from '@weasel-js/prefs';
import { PrefSchemaEditor } from '@weasel-js/prefs-editor';
import s from './PrefsEditorDemo.module.css';

const START = pref.group('Preferences', {
  view: pref.group('View', {
    grid: pref.boolean('Show grid', true),
    gap: pref.number('Grid gap', 16, { min: 4, max: 64, description: 'Space between lines.' }),
    units: pref.enum('Units', 'px', [{ value: 'px', label: 'Pixels' }, { value: 'mm', label: 'Millimeters' }]),
  }),
  export: pref.group('Export', { author: pref.string('Author', '', { description: 'Written into saved files.' }) }),
});

export function PrefsEditorDemo() {
  const [schema, setSchema] = useState<PrefGroup>(START);
  return (
    <div className={s.demo}>
      <div className={s.editor}>
        <PrefSchemaEditor schema={schema} onChange={setSchema} />
      </div>
      <ul className={s.leaves} aria-label="Leaves in the schema">
        {[...prefLeaves(schema)].map(([path, leaf]) => (
          <li key={path}>
            <code>{path}</code> {leaf.kind} “{leaf.name}”
          </li>
        ))}
      </ul>
    </div>
  );
}
