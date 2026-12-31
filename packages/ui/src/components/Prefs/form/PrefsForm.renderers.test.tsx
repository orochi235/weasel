import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pref, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { PrefsForm, type PrefsFormProps } from './PrefsForm';
import type { LeafRenderer } from './renderContext';
import { renderWithIcons } from '../../../testing/withIcons';

afterEach(cleanup);

const schema: PrefGroup = pref.group('', {
  appearance: pref.group('Appearance', { theme: pref.string('Theme', 'light') }),
  size: pref.number('Size', 1),
});
const draw = () => <span>drawn</span>;

describe('PrefsForm renderers', () => {
  it('warns once of a key that is neither a leaf path nor a leaf kind in the schema', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const renderers = { 'apperance.theme': draw, number: draw, 'appearance.theme': draw, colr: draw };
    const { rerender } = renderWithIcons(<PrefsForm schema={schema} values={{}} onChange={() => {}} renderers={renderers} />);
    rerender(<PrefsForm schema={schema} values={{}} onChange={() => {}} renderers={{ ...renderers }} />);
    expect(warn.mock.calls.map(([m]) => m as string)).toEqual([
      expect.stringContaining('key "apperance.theme"'),
      expect.stringContaining('key "colr"'),
    ]);
    warn.mockRestore();
  });

  it('draws a leaf by the renderer named for its path, in a row, an object field, and a bar cell', () => {
    const named = pref.group('', {
      size: pref.number('Size', 1),
      box: {
        kind: 'object', name: 'Box', description: '', default: { w: 2 },
        children: { w: { kind: 'number', name: 'W', description: '', default: 2 } },
      } as PrefLeaf,
      bar: pref.group('Bar', { gap: pref.number('Gap', 3) }, { as: 'bar' }),
    });
    const at = (path: string) => () => <span>{`drawn ${path}`}</span>;
    const { getByText } = renderWithIcons(
      <PrefsForm schema={named} values={{}} onChange={() => {}}
        renderers={{ size: at('size'), 'box.w': at('box.w'), 'bar.gap': at('bar.gap') }} />,
    );
    for (const path of ['size', 'box.w', 'bar.gap']) expect(getByText(`drawn ${path}`)).toBeTruthy();
  });

  it('draws an entry of a plain string list by the renderer named for its path', () => {
    const tags = pref.group('', {
      tags: { kind: 'list', name: 'Tags', description: '', default: [], item: pref.string('Tag', '') } as PrefLeaf,
    });
    const { getAllByText } = renderWithIcons(
      <PrefsForm schema={tags} values={{ tags: ['a', 'b'] }} onChange={() => {}} renderers={{ 'tags.0': draw }} />,
    );
    expect(getAllByText('drawn')).toHaveLength(1);
  });
});

describe('the renderer of an alias', () => {
  const alias = (of: string): PrefLeaf => ({ kind: 'alias', name: 'Quick', description: '', default: undefined, of }) as PrefLeaf;
  const over = (of: string, as?: 'bar'): PrefGroup => pref.group('', {
    size: pref.number('Size', 1),
    quick: pref.group('Quick settings', { size: alias(of) }, as ? { as } : {}),
  });
  const at = (words: string): LeafRenderer => (ctx) => <span>{`${words} ${ctx.pref.kind} at ${ctx.path}`}</span>;
  const form = (schema: PrefGroup, renderers: Record<string, LeafRenderer>, more: Partial<PrefsFormProps> = {}) =>
    renderWithIcons(<PrefsForm layout="list" schema={schema} values={{}} onChange={() => {}} renderers={renderers} {...more} />);
  const drawn = (words: string): number => screen.queryAllByText(new RegExp(`^${words} `)).length;

  it.each([['a row', undefined], ['a bar', 'bar']] as const)("is its own path's, then its target's, then its kind's, in %s", (_, as) => {
    const all = { 'quick.size': at('own'), size: at('target'), number: at('kind') };
    const own = form(over('size', as), all);
    expect(screen.getByText('own number at size')).toBeTruthy();
    own.unmount();
    const target = form(over('size', as), { size: all.size, number: all.number });
    expect(drawn('target')).toBe(2);
    target.unmount();
    form(over('size', as), { number: all.number });
    expect(drawn('kind')).toBe(2);
  });

  it.each([['a row', undefined], ['a bar', 'bar']] as const)('is given the alias itself where it points at nothing, in %s', (_, as) => {
    const { unmount } = form(over('gone', as), { 'quick.size': at('own') });
    expect(screen.getByText('own alias at quick.size')).toBeTruthy();
    unmount();
    form(over('gone', as), { size: at('target') });
    expect(screen.getByText('(alias: no pref at gone)')).toBeTruthy();
  });

  it.each(['quick.size', 'size'])('named for %s keeps an alias marked `heading` a row', (key) => {
    const schema = over('size');
    const quick = schema.children.quick as PrefGroup;
    const headed: PrefGroup = { ...schema, children: { ...schema.children, quick: { ...quick, children: { size: { ...alias('size'), heading: true } as PrefLeaf } } } };
    form(headed, { [key]: at('own') });
    const heading = screen.getByRole('heading', { name: /Quick settings/ });
    expect(heading.textContent).toBe('Quick settings');
    expect(drawn('own')).toBeGreaterThan(0);
  });

  it("draws a split alias's members as it draws the row", () => {
    const schema: PrefGroup = pref.group('', {
      mode: pref.enum('Mode', 'light', [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]),
      size: { ...pref.number('Size', 1), scopes: [{ selector: 'mode' }] } as PrefLeaf,
      quick: pref.group('Quick settings', { size: alias('size') }),
    });
    form(schema, { 'quick.size': at('own') }, { scopes: new Map([['size', { $by: 'mode', $in: { light: 2, dark: 3 } }]]), onChangeAt: () => {}, defaultSplitOpen: ['quick.size'] });
    expect(drawn('own')).toBe(3);
  });

  it('does not reach the fields of an object an alias shows', () => {
    const box = { kind: 'object', name: 'Box', description: '', default: { w: 2 }, children: { w: pref.number('W', 2) } } as PrefLeaf;
    form(pref.group('', { box, quick: pref.group('Quick settings', { size: alias('box') }) }), { 'box.w': at('field') });
    expect(drawn('field')).toBe(2);
  });
});
