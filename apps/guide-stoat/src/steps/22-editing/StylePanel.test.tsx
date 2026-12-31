import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Scene } from '@weasel-js/core';
import type { Paint } from '@weasel-js/paint';
import type { SelectionApi } from '@weasel-js/routing';
import type { StoatData, StoatLayer } from '../18-picking/model';
import { StylePanel as StylePanel22 } from './StylePanel';
import { StylePanel as StylePanel23 } from '../23-containers/StylePanel';
import { StylePanel as StylePanel25 } from '../25-followers/StylePanel';
import { StylePanel as StylePanel26 } from '../26-text/StylePanel';
import { StylePanel as StylePanel36 } from '../36-large/StylePanel';

/** Each row's edit as it was mounted: its action, the ids it paints, and whether it has since unmounted. */
const rows = vi.hoisted(() => [] as { action: string; ids: readonly string[]; shown: unknown; gone: boolean }[]);
vi.mock('@weasel-js/ui/components/ActionEdit', async () => {
  const { useEffect, useRef } = await import('react');
  return {
    useActionEdit: (action: string, params: (v: unknown) => { ids: readonly string[] }, shown: unknown) => {
      const row = useRef<(typeof rows)[number] | null>(null);
      if (row.current === null) {
        row.current = { action, ids: params(undefined).ids, shown, gone: false };
        rows.push(row.current);
      }
      useEffect(() => () => { row.current!.gone = true; }, []);
      return { shown, onInput: () => {}, onChange: () => {}, onCancel: () => {} };
    },
  };
});

// The field itself is the kit's, tested there; the rows' edits are what these tests read.
vi.mock('@weasel-js/ui/components/PaintField', () => ({ PaintField: () => null }));

afterEach(() => {
  cleanup();
  rows.length = 0;
});

type Panel = typeof StylePanel22;
/** A scene holding boxes with these fills, each with the same stroke, and a selection of `ids`. */
function boxes(fills: Record<string, Paint>) {
  const scene = {
    get: (id: string) => (id in fills
      ? { data: { role: 'box', fill: { paint: fills[id] }, stroke: { paint: { color: '#000000' } } } }
      : undefined),
    incarnation: (id: string) => (id in fills ? 1 : undefined),
  } as unknown as Scene<StoatData, StoatLayer>;
  const selection = (current: string[]) => ({ current }) as unknown as SelectionApi;
  return { scene, selection };
}

describe.each([
  ['22', StylePanel22], ['23', StylePanel23], ['25', StylePanel25], ['26', StylePanel26], ['36', StylePanel36],
] as unknown as [string, Panel][])('step %s', (_step, StylePanel) => {
  it('shows one fill for boxes whose paints draw the same, kind and opacity written or not', () => {
    const { scene, selection } = boxes({
      a: { color: '#9ecae1' }, b: { kind: 'solid', color: '#9ecae1ff', opacity: 1 }, c: { color: '#9ecae1', opacity: 0.5 },
    });
    render(<StylePanel scene={scene} selection={selection(['a', 'b'])} />);
    expect(rows.find((r) => r.action === 'setFill')!.shown).toEqual({ color: '#9ecae1' });
    cleanup();
    rows.length = 0;
    render(<StylePanel scene={scene} selection={selection(['a', 'c'])} />);
    expect(rows.find((r) => r.action === 'setFill')!.shown).toBeUndefined();
  });

  it('ends the edit on the old boxes when the selection changes under it', () => {
    const { scene, selection } = boxes({ a: { color: '#9ecae1' }, b: { color: '#fdd0a2' } });
    const view = render(<StylePanel scene={scene} selection={selection(['a'])} />);
    view.rerender(<StylePanel scene={scene} selection={selection(['b'])} />);
    const fills = rows.filter((r) => r.action === 'setFill');
    expect(fills.map((r) => [r.ids, r.gone, r.shown])).toEqual([
      [['a'], true, { color: '#9ecae1' }],
      [['b'], false, { color: '#fdd0a2' }],
    ]);
    expect(rows.filter((r) => r.action === 'setStroke').map((r) => r.gone)).toEqual([true, false]);
  });
});
