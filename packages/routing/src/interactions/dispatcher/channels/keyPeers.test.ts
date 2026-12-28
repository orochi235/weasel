import { describe, expect, it, vi } from 'vitest';
import { joinSurface, passOn } from './keyPeers';

const key = () => new KeyboardEvent('keydown', { key: 'a' });

describe('joinSurface', () => {
  it('lets a release called twice leave a channel that joined since in place', () => {
    const surface = document.createElement('div');
    const first = vi.fn(() => 'had' as const);
    const leave = joinSurface(surface, { key: first });
    leave();
    const later = vi.fn(() => 'had' as const);
    joinSurface(surface, { key: later });
    leave();
    passOn(surface, 'key', () => 'had', key());
    expect(first).not.toHaveBeenCalled();
    expect(later).toHaveBeenCalledOnce();
  });

  it('lets a channel joined twice leave once per release', () => {
    const surface = document.createElement('div');
    const take = vi.fn(() => 'had' as const);
    const peer = { key: take };
    const leaveA = joinSurface(surface, peer);
    joinSurface(surface, peer);
    leaveA();
    leaveA();
    passOn(surface, 'key', () => 'had', key());
    expect(take).toHaveBeenCalledOnce();
  });
});

describe('deferred peers', () => {
  it.each([true, false])('settles the original event when propagation is stopped: %s', async (stopped) => {
    const surface = document.createElement('div');
    document.body.append(surface);
    const remove = vi.spyOn(document, 'removeEventListener');
    const original = new KeyboardEvent('keydown', { bubbles: true, key: 'a' });
    const page = vi.fn(() => original.eventPhase === Event.BUBBLING_PHASE ? 'had' as const : 'waits' as const);
    const leave = joinSurface(surface, { key: page });
    surface.addEventListener('keydown', (e) => {
      if (e !== original) return;
      passOn(surface, 'key', undefined, e);
      if (stopped) e.stopPropagation();
      else surface.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'b' }));
    });
    try {
      surface.dispatchEvent(original);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(page).toHaveBeenCalledTimes(stopped ? 1 : 2);
      expect(remove).toHaveBeenCalledWith('keydown', expect.any(Function));
    } finally {
      leave();
      remove.mockRestore();
      surface.remove();
    }
  });
});
