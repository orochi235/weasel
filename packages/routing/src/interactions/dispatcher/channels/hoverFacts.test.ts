import { describe, expect, it } from 'vitest';
import type { DispatcherViewTarget } from '../gestureDispatcherOptions';
import type { InputEvent } from '../matcher';
import { hoverReports, type Hover } from './hoverFacts';

/** Hover reports over two side-by-side views, A left of x = 100 and B right of it. */
function twoViews() {
  let routed: string | null = 'A';
  const sent: { ev: InputEvent; view: string | null }[] = [];
  const core = {
    toWorld: (x: number, y: number) => ({ x, y }),
    target: () => ({ id: routed }) as unknown as DispatcherViewTarget,
    dispatch: (ev: InputEvent) => { sent.push({ ev, view: routed }); return 'unhandled' as const; },
    routedView: () => routed,
    setRoutedView: (id: string | null) => { routed = id; },
  };
  const reports = hoverReports(core, () => 0);
  const at = (clientX: number): Hover => {
    routed = clientX < 100 ? 'A' : 'B';
    return { clientX, clientY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
  };
  return { reports, sent, at };
}

describe('hoverReports', () => {
  it('reports the hover-off to the view the pointer leaves for another, and the new view hovers from nothing', () => {
    const { reports, sent, at } = twoViews();
    reports.hover(at(10));
    sent.length = 0;
    reports.hover(at(150));
    expect(sent.map(({ ev, view }) => [view, 'off' in ev && ev.off === true, 'from' in ev])).toEqual([['A', true, true], ['B', false, false]]);
  });
});
