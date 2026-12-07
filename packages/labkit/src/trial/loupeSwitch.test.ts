import { describe, expect, it } from 'vitest';
import { createLabLoupeSwitch } from './loupeSwitch';

const at = { x: 0, y: 0 };

describe('createLabLoupeSwitch', () => {
  it('leaves the other lens mounted and on when one release runs twice', () => {
    const loupe = createLabLoupeSwitch();
    const releaseFirst = loupe.mount(() => '#111111');
    loupe.mount(() => '#222222');
    loupe.setOn(true);
    releaseFirst();
    releaseFirst();
    expect(loupe.mounted()).toBe(true);
    expect(loupe.on()).toBe(true);
    expect(loupe.sample(at)).toBe('#222222');
  });

  it('samples the newest surviving registration when a shared sampler unmounts', () => {
    const loupe = createLabLoupeSwitch();
    const a = () => '#aaaaaa';
    const b = () => '#bbbbbb';
    loupe.mount(a);
    loupe.mount(b);
    const releaseNewestA = loupe.mount(a);
    expect(loupe.sample(at)).toBe('#aaaaaa');
    releaseNewestA();
    expect(loupe.sample(at)).toBe('#bbbbbb');
  });
});
