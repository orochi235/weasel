import { useEffect, useState, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { ActionsProvider, useActionsRegistry } from '@weasel-js/routing/react';
import { createDispatcher, type Action } from '@weasel-js/routing';
import type { LeafContext } from '@weasel-js/ui/components/PanelCells';
import { loneLeafContext } from '@weasel-js/ui/components/PrefsSource';
import { WD_RENDERERS } from '../paintRenderers';
import { renderWithIcons } from '../testIcons';

/** The schema's own `data.stroke.paint` leaf: a `paint` leaf, so its default
 *  is a whole `Paint` and not a color string. */
const STROKE_PAINT_LEAF = {
  kind: 'paint',
  name: 'Color',
  default: { kind: 'solid', color: '#000000ff' },
  alpha: true,
} as unknown as LeafContext['pref'];

function ctxWith(value: unknown, selectionKey = ''): LeafContext {
  return {
    ...loneLeafContext('data.stroke.paint', STROKE_PAINT_LEAF, value, () => {}),
    selectionKey,
    unset: value === undefined,
  };
}

const GRADIENT = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 1, y: 0 },
  units: 'bounds',
  stops: [{ offset: 0, color: '#ff0000ff' }, { offset: 1, color: '#0000ffff' }],
};

function colorInputValue(value: unknown): string | undefined {
  const { container } = renderWithIcons(
    <ActionsProvider>{WD_RENDERERS['data.stroke.paint'](ctxWith(value))}</ActionsProvider>,
  );
  return container.querySelector<HTMLInputElement>('input[type="color"]')?.value;
}

describe("WeaselDraw's data.stroke.paint renderer", () => {
  it('shows the color of a solid stroke', () => {
    expect(colorInputValue({ kind: 'solid', color: '#123456ff' })).toBe('#123456');
  });

  it('shows None, not a default color, for no stroke', () => {
    renderWithIcons(<ActionsProvider>{WD_RENDERERS['data.stroke.paint'](ctxWith(undefined))}</ActionsProvider>);
    expect(screen.getByRole('radio', { name: 'None' })).toBeChecked();
  });

  it('edits a gradient stroke as a gradient', () => {
    renderWithIcons(
      <ActionsProvider>{WD_RENDERERS['data.stroke.paint'](ctxWith(GRADIENT))}</ActionsProvider>,
    );
    expect(screen.getByRole('radio', { name: 'Linear' })).toBeChecked();
    expect(screen.getByLabelText('Stop 1')).toBeInTheDocument();
  });
});

describe("WeaselDraw's paint renderers across selections", () => {
  /** Registers a `setFill` that records each paint it is started with. */
  function Recording({ seen, ends = [], children }: { seen: unknown[]; ends?: string[]; children: ReactNode }) {
    const registry = useActionsRegistry();
    const [ready, setReady] = useState(false);
    useEffect(() => {
      if (!registry) return;
      registry.register({
        id: 'setFill',
        label: 'setFill',
        invoker: {
          timing: 'ongoing',
          start: (ctx) => {
            seen.push(ctx.params?.paint);
            return { onMove: () => {}, onEnd: (_ctx, reason) => { ends.push(reason); } };
          },
        },
      } as Action);
      registry.setDispatcher(createDispatcher({
        getAction: (id: string) => registry.list().find((a) => a.id === id),
      }));
      setReady(true);
    }, [registry, seen, ends]);
    return ready ? <>{children}</> : null;
  }

  it('do not offer a new selection the last one\'s gradient', () => {
    const seen: unknown[] = [];
    const at = (value: unknown, key: string) => (
      <ActionsProvider>
        <Recording seen={seen}>{WD_RENDERERS['data.fill.paint'](ctxWith(value, key))}</Recording>
      </ActionsProvider>
    );
    const { rerender } = renderWithIcons(at(GRADIENT, 'a'));
    rerender(at({ kind: 'solid', color: '#123456ff' }, 'b'));
    fireEvent.click(screen.getByRole('radio', { name: 'Linear' }));

    const paint = seen.at(-1) as typeof GRADIENT;
    expect(paint.kind).toBe('linear-gradient');
    expect(paint.stops[0].color).toBe('#123456ff');
  });

  it('ends the action canceled, committing nothing, when a scrub is canceled', () => {
    const seen: unknown[] = [];
    const ends: string[] = [];
    const red = { kind: 'solid', color: '#ff0000ff' };
    renderWithIcons(
      <ActionsProvider>
        <Recording seen={seen} ends={ends}>{WD_RENDERERS['data.fill.paint'](ctxWith(red, 'a'))}</Recording>
      </ActionsProvider>,
    );
    const slider = screen.getByRole<HTMLInputElement>('slider', { name: /opacity$/i });
    fireEvent.pointerDown(slider);
    fireEvent.input(slider, { target: { value: '40' } });
    expect(seen).toHaveLength(1);
    fireEvent.keyDown(slider, { key: 'Escape' });
    expect(ends).toEqual(['cancel']);
    expect(screen.getByRole<HTMLInputElement>('slider', { name: /opacity$/i }).value).toBe('100');
  });
});
