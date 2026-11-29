import { describe, it, expect } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { formWith } from './tunedForm';

const run = (form: ReturnType<typeof formWith>): PrefGroup | null => (typeof form === 'function' ? form({}) : form);

describe('formWith', () => {
  it('keeps the added form\'s name when the own form has none', () => {
    const own: PrefGroup = { name: '', children: {} };
    const added: PrefGroup = { name: 'Brush', children: {} };
    expect(run(formWith(own, added))?.name).toBe('Brush');
  });

  it('keeps the added form\'s fields the own form leaves undefined', () => {
    const own: PrefGroup = { name: 'Paint', description: undefined, children: {} };
    const added: PrefGroup = { name: 'Brush', description: 'Tip and flow', children: {} };
    expect(run(formWith(own, added))?.description).toBe('Tip and flow');
  });

  it('names the merged form for the own form where it names itself', () => {
    const own: PrefGroup = { name: 'Paint', children: {} };
    const added: PrefGroup = { name: 'Brush', children: {} };
    expect(run(formWith(own, added))?.name).toBe('Paint');
  });
});
