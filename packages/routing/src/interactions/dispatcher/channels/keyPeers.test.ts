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
