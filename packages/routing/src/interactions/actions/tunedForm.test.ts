import { describe, it, expect } from 'vitest';
import { pref, type PrefGroup } from '@weasel-js/prefs-schema';
import { formWith } from './tunedForm';

const run = (form: ReturnType<typeof formWith>): PrefGroup | null => (typeof form === 'function' ? form({}) : form);

describe('formWith', () => {
  it('scopes root and nested conditions to their fields and leaves the nested switch enabled', () => {
    const own: PrefGroup = {
      name: 'Paint', showIf: { path: 'paint' },
      children: { amount: pref.number('Amount', 1) },
    };
    const added: PrefGroup = {
      name: 'Brush', showIf: { path: 'advanced' },
      children: {
        brush: {
          name: 'Brush', enableIf: { from: 'group', path: 'on' },
          children: { on: pref.boolean('On', true), width: pref.number('Width', 2) },
        },
      },
    };
    const extra = { ...own, children: { ...own.children, brush: pref.group('Brush', { size: pref.number('Size', 3) }) } };
    const merged = run(formWith(extra, added));
    const brush = merged?.children.brush as PrefGroup;
    expect(merged?.showIf).toBeUndefined();
    expect(merged?.children.amount?.showIf).toEqual({ path: 'paint' });
    expect(brush.children.width).toMatchObject({ showIf: { path: 'advanced' }, enableIf: { path: 'brush.on' } });
    expect(brush.children.size?.showIf).toEqual({ path: 'paint' });
    expect(brush.children.on?.enableIf).toBeUndefined();
  });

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

  it('keeps a tab or fragment the added form is drawn as, dropping only a bar', () => {
    expect(run(formWith(undefined, { name: 'Brush', as: 'tab', children: {} }))?.as).toBe('tab');
    expect(run(formWith(undefined, { name: 'Brush', as: 'fragment', children: {} }))?.as).toBe('fragment');
    expect(run(formWith(undefined, { name: 'Brush', as: 'bar', children: {} }))?.as).toBeUndefined();
  });

  it('merges a group both forms declare, the own form\'s leaf winning where both have one', () => {
    const width = pref.number('Width', 2);
    const own: PrefGroup = { name: 'Paint', children: { brush: { name: 'Brush', children: { width } } } };
    const added: PrefGroup = {
      name: '',
      children: { brush: { name: 'Brush', children: { width: pref.number('Width', 9), hardness: pref.number('Hardness', 0.5) } } },
    };
    const brush = run(formWith(own, added))?.children.brush as PrefGroup;
    expect(Object.keys(brush.children)).toEqual(['width', 'hardness']);
    expect(brush.children.width).toBe(width);
  });
});
