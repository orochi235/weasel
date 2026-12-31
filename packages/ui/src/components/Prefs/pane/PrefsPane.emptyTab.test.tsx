import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsForm } from '../form/PrefsForm';
import { PrefsPane } from './PrefsPane';
import type { WalkCtx } from '../row/PrefsRow';
import { createValuesSource } from '@weasel-js/prefs';

afterEach(cleanup);

const flag = (name: string, more: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, ...more }) as PrefLeaf;

const PAGE: PrefGroup = {
  name: 'Page',
  children: {
    one: { name: 'One', as: 'tab', children: { a: flag('Alpha') } },
    empty: { name: 'Empty', as: 'tab', children: {} },
    veiled: { name: 'Veiled', as: 'tab', children: { v: flag('Vee', { hidden: true }) } },
    two: { name: 'Two', as: 'tab', children: { b: flag('Beta') } },
  },
};

const tabs = (): Array<string | null> => within(screen.getByRole('tablist')).getAllByRole('tab').map((t) => t.textContent);

function pane(more: Partial<WalkCtx> = {}) {
  const onChange = () => {};
  const ctx: WalkCtx = { source: createValuesSource(PAGE, () => ({}), onChange), values: {}, onChange, ...more };
  render(<PrefsPane ctx={ctx} group={PAGE} path="" scrollRef={createRef()} />);
}

describe('a tab with no row to draw, in PrefsPane', () => {
  it('is left out of the strip, and the tabs around it share one', () => {
    pane();
    expect(tabs()).toEqual(['One', 'Two']);
  });

  it('counts a hidden leaf as a row where the form draws hidden leaves', () => {
    pane({ showHidden: true });
    expect(tabs()).toEqual(['One', 'Veiled', 'Two']);
  });

  it('stays in a form that keeps empty groups to drop into', () => {
    render(<PrefsForm schema={{ name: 'Root', children: { page: PAGE } }} values={{}} onChange={() => {}} layout="list" showEmpty />);
    expect(tabs()).toEqual(['One', 'Empty', 'Veiled', 'Two']);
  });
});

describe('a run of tabs whose first has nothing to draw, in PrefsPane', () => {
  const page = (veiled: boolean): PrefGroup => ({
    name: 'Page',
    children: {
      one: { name: 'One', as: 'tab', children: { a: flag('Alpha', { hidden: veiled }) } },
      two: { name: 'Two', as: 'tab', children: { b: flag('Beta') } },
      three: { name: 'Three', as: 'tab', children: { c: flag('Gamma') } },
    },
  });

  it('keeps its pick when the first tab empties', () => {
    const onChange = () => {};
    const draw = (veiled: boolean) => {
      const group = page(veiled);
      const ctx: WalkCtx = { source: createValuesSource(group, () => ({}), onChange), values: {}, onChange };
      return <PrefsPane ctx={ctx} group={group} path="" scrollRef={createRef()} />;
    };
    const { rerender } = render(draw(false));
    fireEvent.click(screen.getByRole('tab', { name: 'Three' }));
    rerender(draw(true));
    expect(tabs()).toEqual(['Two', 'Three']);
    expect(screen.getByRole('tab', { name: 'Three' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('a resettable tab, in PrefsPane', () => {
  const page: PrefGroup = {
    name: 'Page',
    children: { look: { name: 'Look', as: 'tab', resettable: true, children: { a: flag('Alpha'), b: flag('Beta') } } },
  };
  const draw = (values: Record<string, unknown>, onChange: (path: string, value: unknown) => void) => {
    const ctx: WalkCtx = { source: createValuesSource(page, () => values, onChange), values, onChange };
    render(<PrefsPane ctx={ctx} group={page} path="" scrollRef={createRef()} />);
    return screen.getByRole('button', { name: 'Reset Look' });
  };

  it('resets every setting in it', () => {
    const wrote: string[] = [];
    fireEvent.click(draw({ look: { a: true, b: true } }, (path) => { wrote.push(path); }));
    expect(wrote).toEqual(['look.a', 'look.b']);
  });

  it('draws its reset disabled at the defaults', () => {
    expect(draw({ look: { a: false, b: false } }, () => {})).toHaveAttribute('aria-disabled', 'true');
  });
});
