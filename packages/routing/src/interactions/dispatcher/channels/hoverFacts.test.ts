import { describe, expect, it } from 'vitest';
import type { DispatcherViewTarget } from '../contract/gestureDispatcherOptions';
import type { SavedRoute } from '../dispatchCore';
import type { Dispatcher } from '../contract/dispatcherApi';
import type { InputEvent } from '../routes/matcher';
import { hoverReports, type Hover } from './hoverFacts';

/** Hover reports over two side-by-side views, A left of x = 100 and B right of it, each finding a body under the
 *  pointer below x = 50 in its own space and nothing past it. */
function twoViews(pointersHeld: () => number = () => 0) {
  let routed: string | null = 'A';
  const sent: { ev: InputEvent; view: string | null }[] = [];
  const open = new Map<string | null, Dispatcher>([['A', {} as Dispatcher], ['B', {} as Dispatcher]]);
  const core = {
    toWorld: (x: number, y: number) => x === 199 ? null : ({ x: routed === 'B' ? x - 100 : x, y }),
    target: () => ({
      id: routed, dispatcher: open.get(routed)!, classifyTarget: (w: { x: number }) => ({ bodyTarget: w.x < 50 ? 'unselected-body' : 'empty' }),
    }) as unknown as DispatcherViewTarget,
    dispatch: (ev: InputEvent) => { sent.push({ ev, view: routed }); return 'unhandled' as const; },
    routedView: () => routed,
    setRoutedView: (id: string | null) => { routed = id; },
    saveRoute: () => ({ id: routed, dispatcher: open.get(routed)! }),
    restoreRoute: (view: SavedRoute) => {
      if (open.get(view.id) !== view.dispatcher) return false;
      routed = view.id;
      return true;
    },
  };
  const reports = hoverReports(core, pointersHeld);
  const at = (clientX: number): Hover => {
    routed = clientX < 100 ? 'A' : 'B';
    return { clientX, clientY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
  };
  return { reports, sent, at, core, open };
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

  it('settles a crossing even when the new view does not hear the move', () => {
    const { reports, sent, at } = twoViews(() => 1);
    reports.hover(at(10));
    reports.unheard(at(110));
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({ view: 'A', ev: { off: true, crossed: true } });
  });

  it('ends the hover at the last mapped point when mapping fails in the same view', () => {
    const { reports, sent, at } = twoViews();
    reports.hover(at(110));
    reports.hover(at(199));
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({ view: 'B', ev: { off: true, clientX: 110 } });
    reports.hover(at(120));
    expect(sent[2]!.ev).not.toHaveProperty('from');
  });

  it('restores the current route when closing the old view reenters routing', () => {
    const { reports, sent, at, core, open } = twoViews();
    reports.hover(at(10));
    open.delete('A');
    const restore = core.restoreRoute;
    core.restoreRoute = (view) => {
      if (view.id === 'A') {
        core.setRoutedView(null);
        return false;
      }
      return restore(view);
    };
    reports.hover(at(110));
    expect(sent[1]!.view).toBe('B');
  });

  it('settles the previous view when the new view cannot map the point', () => {
    const { reports, sent, at } = twoViews();
    reports.hover(at(10));
    reports.hover(at(199));
    expect(sent.map(({ view }) => view)).toEqual(['A', 'A']);
    expect(sent.at(-1)!.ev).toMatchObject({ off: true, crossed: true });
  });

  it('settles the previous view and samples a release with no intervening move', () => {
    const { reports, sent, at } = twoViews();
    reports.hover(at(10));
    reports.released(at(180));
    reports.hover(at(110));
    expect(sent[1]!.ev).toMatchObject({ off: true, crossed: true });
    expect(sent[2]!.ev).toMatchObject({ from: { bodyTarget: 'empty' } });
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
    reports.unheard(at(20));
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
    reports.unheard(at(20));
    sent.length = 0;
    reports.released(at(150));
    expect(sent.map(({ ev, view }) => [view, 'off' in ev && ev.off === true, ev.kind === 'hover' ? ev.from?.bodyTarget : null]))
      .toEqual([['A', true, 'unselected-body']]);
  });

  it('leaves from what the last hover reported when unheard moves went on before the pointer left', () => {
    const { reports, sent, at } = twoViews(() => 1);
    reports.hover(at(10));
    reports.unheard(at(20));
    sent.length = 0;
    const out = at(80);
    reports.leave(out);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.ev).toMatchObject({ kind: 'hover', off: true, clientX: 80, bodyTarget: 'empty', from: { bodyTarget: 'unselected-body' } });
  });

  it('owes no hover-off to a view it only let go in', () => {
    const { reports, sent, at } = twoViews(() => 1);
    reports.hover(at(10));
    reports.unheard(at(20));
    const up = at(150);
    reports.released(up);
    sent.length = 0;
    reports.leave(up);
    expect(sent).toEqual([]);
  });

  it('leaves with the modifiers held now, not those the last hover had', () => {
    const { reports, sent, at } = twoViews();
    const shifted = { ...at(10), shiftKey: true };
    reports.hover(shifted);
    reports.leave({ ...shifted, shiftKey: false });
    expect(sent.at(-1)!.ev).toMatchObject({ off: true, shiftKey: false, from: { bodyTarget: 'unselected-body' } });
  });

  it.each([['closed', undefined], ['was replaced by one with its id', {} as Dispatcher]])(
    'sends no hover-off once the hovered view %s', (_how, successor) => {
      const { reports, sent, at, open } = twoViews();
      reports.hover(at(10));
      if (successor) open.set('A', successor);
      else open.delete('A');
      sent.length = 0;
      reports.hover(at(150));
      expect(sent.map(({ ev, view }) => [view, 'off' in ev])).toEqual([['B', false]]);
    });

  it('hovers from nothing in a view that replaced the hovered one under its id', () => {
    const { reports, sent, at, open } = twoViews();
    reports.hover(at(10));
    open.set('A', {} as Dispatcher);
    sent.length = 0;
    reports.hover(at(20));
    expect(sent.map(({ ev }) => ['off' in ev, 'from' in ev])).toEqual([[false, false]]);
  });
});
