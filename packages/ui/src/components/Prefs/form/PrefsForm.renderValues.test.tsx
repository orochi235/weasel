import { describe, expect, it } from 'vitest';
import { pref, type PrefGroup, type PrefValueBase } from '@weasel-js/prefs';
import { PrefsForm, type LeafContext } from './PrefsForm';
import { renderWithIcons } from '../../../testing/withIcons';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { sized: PrefValueBase<'sized', number> }
}

describe('PrefsForm renderer context', () => {
  it("carries the form's whole values, so a row can read another setting", () => {
    const schema: PrefGroup = {
      name: '',
      children: { unit: pref.string('Unit', 'px'), size: { kind: 'sized', name: 'Size', description: '', default: 1 } },
    };
    const seen: LeafContext[] = [];
    const values = { unit: 'em', size: 3 };
    renderWithIcons(
      <PrefsForm
        schema={schema}
        values={values}
        onChange={() => {}}
        renderers={{ sized: (ctx) => (seen.push(ctx), <span>sized</span>) }}
      />,
    );
    expect(seen.at(-1)?.values).toBe(values);
  });
});
