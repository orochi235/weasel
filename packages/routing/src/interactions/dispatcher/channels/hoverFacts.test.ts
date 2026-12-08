import { describe, expect, it } from 'vitest';
import type { DispatcherViewTarget } from '../gestureDispatcherOptions';
import type { InputEvent } from '../matcher';
import { hoverReports, type Hover } from './hoverFacts';

/** Hover reports over two side-by-side views, A left of x = 100 and B right of it, each finding a body under the
 *  pointer below x = 50 in its own space and nothing past it. */
function twoViews(pointersHeld: () => number = () => 0) {
  let routed: string | null = 'A';
  const sent: { ev: InputEvent; view: string | null }[] = [];
  const core = {
    toWorld: (x: number, y: number) => ({ x: routed === 'B' ? x - 100 : x, y }),
    target: () => ({
      id: routed, classifyTarget: (w: { x: number }) => ({ bodyTarget: w.x < 50 ? 'unselected-body' : 'empty' }),
    }) as unknown as DispatcherViewTarget,
    dispatch: (ev: InputEvent) => { sent.push({ ev, view: routed }); return 'unhandled' as const; },
    routedView: () => routed,
    setRoutedView: (id: string | null) => { routed = id; },
  };
  const reports = hoverReports(core, pointersHeld);
  const at = (clientX: number): Hover => {
    routed = clientX < 100 ? 'A' : 'B';
    return { clientX, clientY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
  };
  return { reports, sent, at, core };
}

describe('hoverReports', () => {
  it('reports the hover-off to the view the pointer leaves for another, and the new view hovers from nothing', () => {
    const { reports, sent, at } = twoViews();
    reports.hover(at(10));
    sent.length = 0;
    reports.hover(at(150));
    expect(sent.map(({ ev, view }) => [view, 'off' in ev && ev.off === true, 'from' in ev])).toEqual([['A', true, true], ['B', false, false]]);
    expect(sent[0]!.ev).toMatchObject({ crossed: true });
  });

  it('marks only a hover-off for crossing into another view as crossed, not one for leaving the surface', () => {
    const { reports, sent, at } = twoViews();
    reports.hover(at(10));
    reports.leave(at(10));
    expect(sent.at(-1)!.ev).toMatchObject({ off: true });
    expect('crossed' in sent.at(-1)!.ev).toBe(false);
  });

  it('answers what a release found only in the view it was found in', () => {
    const { reports, core, at } = twoViews(() => 1);
    reports.hover(at(10));
    reports.unheard();
    const release = { ...at(150) };
    core.setRoutedView('A');
    reports.released(release);
    expect(reports.whereAt(release)).toBeDefined();
    core.setRoutedView('B');
    expect(reports.whereAt(release)).toBeUndefined();
  });

  it('reports the hover-off to the view it last hovered in when an unheard press lets go in another', () => {
    const { reports, sent, at } = twoViews(() => 1);
    reports.hover(at(10));
    reports.unheard();
    sent.length = 0;
    reports.released(at(150));
    expect(sent.map(({ ev, view }) => [view, 'off' in ev && ev.off === true, ev.kind === 'hover' ? ev.from?.bodyTarget : null]))
      .toEqual([['A', true, 'unselected-body']]);
  });

  it('leaves from what the last hover reported when unheard moves went on before the pointer left', () => {
    const { reports, sent, at } = twoViews(() => 1);
    reports.hover(at(10));
    reports.unheard();
    sent.length = 0;
    const out = at(80);
    reports.leave(out);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.ev).toMatchObject({ kind: 'hover', off: true, clientX: 80, bodyTarget: 'empty', from: { bodyTarget: 'unselected-body' } });
  });
});
