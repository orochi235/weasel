import { describe, expect, it } from 'vitest';
import type { InputEvent } from '../matcher';
import { touchView } from './touchView';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const pinch = (end?: 'commit'): InputEvent =>
  ({ kind: 'multitouch', fingers: 2, ...(end ? { end } : {}), ...MODS } as unknown as InputEvent);

describe('touchView', () => {
  it('pins a gesture opened past an ended one no tap followed to the view it lands in, before it converts anything', () => {
    let routed: string | null = 'A';
    const touch = touchView({
      dispatch: () => 'handled', dispatcherNow: () => ({ inFlight: () => new Map() }) as never,
      routedView: () => routed, setRoutedView: (id) => { routed = id; },
    });
    touch.dispatch(pinch());
    touch.dispatch(pinch('commit'));
    routed = 'B';
    touch.pressed();
    expect(touch.within(() => routed)).toBe('B');
  });
});
