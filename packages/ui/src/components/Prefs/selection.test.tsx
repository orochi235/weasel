import { act, cleanup, render, renderHook } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsForm } from './PrefsForm';
import { MARKED, useHeldTab } from './selection';

afterEach(cleanup);

const flag = (name: string) => ({ kind: 'boolean', name, description: '', default: false }) as const;

const marked = (container: HTMLElement) =>
  [...container.querySelectorAll(MARKED)].map((el) => el.getAttribute('data-pref-path'));

describe('a selected fragment', () => {
  it('marks the rows of a fragment directly inside it, and not those of a section inside it', () => {
    const schema: PrefGroup = {
      name: 'Preferences',
      children: {
        look: { name: 'Look', as: 'fragment', children: {
          a: flag('A'),
          inner: { name: 'Inner', as: 'fragment', children: { b: flag('B') } },
          boxed: { name: 'Boxed', as: 'section', children: { c: flag('C') } },
        } },
      },
    };
    const { container } = render(<PrefsForm schema={schema} onChange={() => {}} selected={['look']} />);
    expect(marked(container)).toEqual(['look.a', 'look.inner.b', 'look.boxed']);
  });
});

describe('useHeldTab', () => {
  it('opens the tab a selection lies in once that tab is drawn, though the selection arrived first', () => {
    const { result, rerender } = renderHook(
      ({ ids, holder, lead }: { ids: string[]; holder: string | undefined; lead: string | undefined }) => useHeldTab(ids, holder, lead),
      { initialProps: { ids: ['a', 'b'], holder: undefined as string | undefined, lead: undefined as string | undefined } },
    );
    expect(result.current[0]).toBe('a');
    rerender({ ids: ['a'], holder: undefined, lead: 'b.x' });
    expect(result.current[0]).toBe('a');
    rerender({ ids: ['a', 'b'], holder: 'b', lead: 'b.x' });
    expect(result.current[0]).toBe('b');
    act(() => result.current[1]('a'));
    rerender({ ids: ['a', 'b'], holder: 'b', lead: 'b.x' });
    expect(result.current[0]).toBe('a');
  });
});
