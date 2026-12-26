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

  it('holds back a listener another removed and added again until the next fire', () => {
    const { mm, fire } = makeMatchMedia({ '(q)': false });
    const list = mm('(q)');
    const second = vi.fn();
    list.addEventListener('change', () => {
      list.removeEventListener('change', second);
      list.addEventListener('change', second);
    }, { once: true });
    list.addEventListener('change', second);
    fire('(q)', true);
    expect(second).not.toHaveBeenCalled();
    fire('(q)', false);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('keeps one callback on two lists of a query as two subscriptions', () => {
    const { mm, fire, listenerCount } = makeMatchMedia({ '(q)': false });
    const [a, b] = [mm('(q)'), mm('(q)')];
    const shared = vi.fn();
    a.addEventListener('change', shared);
    b.addEventListener('change', shared);
    expect(listenerCount('(q)')).toBe(2);
    a.removeEventListener('change', shared);
    fire('(q)', true);
    expect(shared).toHaveBeenCalledTimes(1);
    expect(shared).toHaveBeenCalledWith(expect.objectContaining({ media: '(q)', matches: true }));
  });
});
