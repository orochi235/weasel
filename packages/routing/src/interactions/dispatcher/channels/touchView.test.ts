import { describe, expect, it } from 'vitest';
import type { InputEvent } from '../routes/matcher';
import type { SavedRoute } from '../dispatchCore';
import type { Dispatcher } from '../contract/dispatcherApi';
import { touchView } from './touchView';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const pinch = (end?: 'commit'): InputEvent =>
  ({ kind: 'multitouch', fingers: 2, ...(end ? { end } : {}), ...MODS } as unknown as InputEvent);

/** A core over views A and B, each on a dispatcher of its own holding what `inFlight` says; `close` ends a view's life. */
function stubCore(inFlight: () => string[] = () => []) {
  let routed: string | null = 'A';
  const make = () => ({ inFlight: () => new Map(inFlight().map((id) => [id, {}])) }) as unknown as Dispatcher;
  const live = new Map<string | null, Dispatcher>([[null, make()], ['A', make()], ['B', make()]]);
  const sent: { on: Dispatcher; ev: InputEvent }[] = [];
  const now = () => live.get(routed)!;
  return {
    live, sent, make, route: (id: string) => { routed = id; },
    core: {
      dispatch: (ev: InputEvent, on?: Dispatcher) => { sent.push({ on: on ?? now(), ev }); return 'handled' as const; },
      dispatcherNow: now, routedView: () => routed, setRoutedView: (id: string | null) => { routed = id; },
      saveRoute: () => ({ id: routed, dispatcher: now() }),
      restoreRoute: (r: SavedRoute) => {
        if (live.get(r.id) !== r.dispatcher) return false;
        routed = r.id;
        return true;
      },
    },
  };
}

describe('touchView', () => {
  it('pins a gesture opened past an ended one no tap followed to the view it lands in, before it converts anything', () => {
    const { core, route } = stubCore();
    const touch = touchView(core);
    touch.dispatch(pinch());
    touch.dispatch(pinch('commit'));
    route('B');
    touch.pressed();
    expect(touch.within(() => core.routedView())).toBe('B');
  });

  it('sends no further samples after the gesture’s view is replaced', () => {
    let holding = false;
    const { core, live, sent, make } = stubCore(() => (holding ? ['multitouch-2'] : []));
    const touch = touchView(core);
    touch.dispatch(pinch());
    live.set('A', make());
    sent.length = 0;
    touch.dispatch(pinch());
    expect(sent).toEqual([]);
    holding = true;
    touch.dispatch(pinch('commit'));
    expect(sent).toEqual([]);
  });
});
