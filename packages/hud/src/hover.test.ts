import { describe, expect, it } from 'vitest';
import { createHover, type Hover } from './hover';
import type { Widget } from './widget';

const MOVE = {} as PointerEvent;

/** A widget logging the pointer events it hears, and running `onLeave` as it hears a `hoverleave`. */
function widget(id: string, log: string[], onLeave: () => void = () => {}) {
  const w = {
    id, bounds: { x: 0, y: 0, width: 10, height: 10 }, hidden: false, disposed: false,
    draw: () => [], hitTest: () => true, dispose: () => {},
    onPointer: (e: { type: string }) => { log.push(`${id} ${e.type}`); if (e.type === 'hoverleave') onLeave(); },
  };
  return w satisfies Widget;
}

const live = (w: Widget) => w.disposed !== true;

describe('createHover', () => {
  it('has let a widget go by the time it hears it was left, so it can detach the HUD', () => {
    const log: string[] = [];
    const hover: Hover = createHover(() => {}, live);
    const w = widget('a', log, () => { hover.clear(); });
    hover.move(w, 1, 1, MOVE);
    hover.leave();
    expect(log).toEqual(['a hovermove', 'a hoverleave']);
  });

  it('tells the widget the pointer went to nothing when a leave detaches the HUD', () => {
    const log: string[] = [];
    const hover: Hover = createHover(() => {}, live);
    hover.move(widget('a', log, () => { hover.clear(); }), 1, 1, MOVE);
    hover.move(widget('b', log), 1, 1, MOVE);
    hover.leave();
    expect(log).toEqual(['a hovermove', 'a hoverleave']);
  });

  it('delivers only the newest move to the same widget after a reentrant leave', () => {
    const points: number[] = [];
    const hover = createHover(() => {}, live);
    const b: Widget = {
      ...widget('b', []),
      onPointer: (e) => { if (e.type === 'hovermove') points.push(e.x); },
    };
    hover.move(widget('a', [], () => { hover.move(b, 2, 0, MOVE); }), 0, 0, MOVE);
    hover.move(b, 1, 0, MOVE);
    expect(points).toEqual([2]);
  });

  it.each(['disposed', 'hidden'] as const)('tells nothing to a widget the leave before it left %s, and hovers it once it is back', (gone) => {
    const log: string[] = [];
    const hover = createHover(() => {}, live);
    const b = widget('b', log);
    hover.move(widget('a', log, () => { b[gone] = true; }), 1, 1, MOVE);
    hover.move(b, 1, 1, MOVE);
    expect(log).toEqual(['a hovermove', 'a hoverleave']);
    b[gone] = false;
    hover.move(b, 1, 1, MOVE);
    hover.leave();
    expect(log.slice(2)).toEqual(['b hovermove', 'b hoverleave']);
  });
});
