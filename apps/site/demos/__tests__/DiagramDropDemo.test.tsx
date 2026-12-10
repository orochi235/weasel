import { act, cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DiagramViewProps } from '@weasel-js/diagram';

const seen = vi.hoisted(() => ({ props: null as DiagramViewProps | null, specs: null as unknown }));
vi.mock('@weasel-js/diagram', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/diagram')>()),
  DiagramView: (props: DiagramViewProps) => { seen.props = props; seen.specs = props.specs; return null; },
}));

const { DiagramDropDemo } = await import('../DiagramDropDemo');

afterEach(cleanup);

describe('DiagramDropDemo', () => {
  it('keeps a note out of the row whether it is dropped from the palette or dragged in', () => {
    render(<DiagramDropDemo />);
    const { canDropItem, canReparent } = seen.props!;
    expect(canDropItem!('note', { container: 'row', index: 0, at: { x: 0, y: 0 } } as never)).toEqual({ refuse: 'Notes stay out of the row' });
    expect(canReparent!(['note-1'], 'row')).toEqual({ refuse: 'Notes stay out of the row' });
    expect(canReparent!(['step-2', 'note-1'], 'row')).toEqual({ refuse: 'Notes stay out of the row' });
    expect(canReparent!(['step-2'], 'row')).toBe(true);
    expect(canReparent!(['note-1'], 'shelf')).toEqual({ refuse: 'The shelf is locked' });
  });

  it('numbers palette drops one after another under StrictMode', () => {
    render(<StrictMode><DiagramDropDemo /></StrictMode>);
    const drop = () => act(() => { seen.props!.onDropItem!({ item: 'step', container: null, index: null, at: { x: 300, y: 300 } } as never); });
    drop();
    drop();
    const ids = JSON.stringify(seen.specs).match(/step-\d+/g) ?? [];
    const made = [...new Set(ids)].map((id) => Number(id.slice(5))).sort((a, b) => a - b);
    expect(made).toHaveLength(2);
    expect(made[1]! - made[0]!).toBe(1);
  });
});
