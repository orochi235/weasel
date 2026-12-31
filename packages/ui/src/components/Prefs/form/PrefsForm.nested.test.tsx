import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { PrefsForm, type PrefsFormProps } from './PrefsForm';

afterEach(cleanup);

const flag = (name: string): PrefLeaf => ({ kind: 'boolean', name, description: '', default: false }) as PrefLeaf;
const schema = (name: string): PrefGroup => ({
  name, children: { a: flag(`${name} A`), host: flag(`${name} Host`), c: flag(`${name} C`) },
});

type Told = NonNullable<PrefsFormProps['onSelect']>;

/** A form of `a`, `host` and `c` whose `host` row draws a form of the same paths. */
function Nested({ outer, inner, selected }: { outer: Told; inner: Told; selected?: readonly string[] }) {
  const nested = <PrefsForm schema={schema('Inner')} onChange={() => {}} onSelect={inner} />;
  return <PrefsForm schema={schema('Outer')} onChange={() => {}} onSelect={outer} selected={selected} renderers={{ host: () => nested }} />;
}

describe('a form nested in a form of the same paths', () => {
  it('reports a press on an inner row by that form’s path inside, and by the row holding it outside', () => {
    const [outer, inner] = [vi.fn<Told>(), vi.fn<Told>()];
    render(<Nested outer={outer} inner={inner} />);
    fireEvent.pointerDown(screen.getByText('Inner C'));
    expect(inner.mock.calls).toEqual([['c', { toggle: false }]]);
    expect(outer.mock.calls).toEqual([['host', { toggle: false }]]);
  });

  it('reports focus the same way', () => {
    const [outer, inner] = [vi.fn<Told>(), vi.fn<Told>()];
    render(<Nested outer={outer} inner={inner} />);
    fireEvent.focus(screen.getByLabelText('Inner C'));
    expect(inner.mock.calls).toEqual([['c', { toggle: false }]]);
    expect(outer.mock.calls).toEqual([['host', { toggle: false }]]);
  });

  it('picks a range of the outer form’s own rows', () => {
    const outer = vi.fn<Told>();
    render(<Nested outer={outer} inner={() => {}} selected={['a']} />);
    fireEvent.pointerDown(screen.getByText('Outer C'), { shiftKey: true });
    expect(outer.mock.calls).toEqual([['c', { toggle: false, range: ['a', 'host', 'c'] }]]);
  });

  it('reports a press on the inner form off its rows to the outer form only', () => {
    const [outer, inner] = [vi.fn<Told>(), vi.fn<Told>()];
    const { container } = render(<Nested outer={outer} inner={inner} />);
    fireEvent.pointerDown(container.querySelector('[data-pref-form] [data-pref-form]')!);
    expect(inner).not.toHaveBeenCalled();
    expect(outer.mock.calls).toEqual([['host', { toggle: false }]]);
  });
});
