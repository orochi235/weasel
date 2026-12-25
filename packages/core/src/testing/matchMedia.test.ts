import { describe, expect, it, vi } from 'vitest';
import { makeMatchMedia } from './matchMedia';

describe('makeMatchMedia', () => {
  it('answers matches live on a list held across fire()', () => {
    const { mm, fire } = makeMatchMedia({ '(q)': false });
    const list = mm('(q)');
    fire('(q)', true);
    expect(list.matches).toBe(true);
  });

  it('runs a listener that rearms its own query once per fire', () => {
    const { mm, fire } = makeMatchMedia({ '(q)': false });
    const list = mm('(q)');
    let calls = 0;
    const cb = () => {
      calls++;
      list.removeEventListener('change', cb);
      list.addEventListener('change', cb);
    };
    list.addEventListener('change', cb);
    fire('(q)', true);
    expect(calls).toBe(1);
  });

  it('skips a listener another removed before its turn', () => {
    const { mm, fire } = makeMatchMedia({ '(q)': false });
    const list = mm('(q)');
    const second = vi.fn();
    list.addEventListener('change', () => list.removeEventListener('change', second));
    list.addEventListener('change', second);
    fire('(q)', true);
    expect(second).not.toHaveBeenCalled();
  });
});
