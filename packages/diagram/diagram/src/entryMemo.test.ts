import { describe, expect, it, vi } from 'vitest';
import { entryMemo } from './entryMemo';

describe('entryMemo', () => {
  it('hands every holder of the same keys one entry, and builds afresh once none holds it', () => {
    const memo = entryMemo<object>();
    const build = vi.fn(() => ({}));
    const frame = {};
    const a = memo(['id', frame], build);
    const b = memo(['id', frame], build);
    expect(b.value).toBe(a.value);
    a.release();
    expect(memo(['id', frame], build).value).toBe(a.value);
    b.release();
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('keeps no primitive key once its last holder releases', () => {
    const memo = entryMemo<object>();
    const first = memo(['live-1'], () => ({}));
    first.release();
    first.release();
    const again = memo(['live-1'], () => ({}));
    expect(again.value).not.toBe(first.value);
  });

  it("drops a tuple's value at its last release while a longer tuple sharing its keys is held", () => {
    const memo = entryMemo<object>();
    const short = memo(['painter'], () => ({}));
    const long = memo(['painter', 'dark'], () => ({}));
    short.release();
    expect(memo(['painter'], () => ({})).value).not.toBe(short.value);
    expect(memo(['painter', 'dark'], () => ({})).value).toBe(long.value);
  });

  it('holds nothing for a build that throws', () => {
    const memo = entryMemo<object>();
    expect(() => memo(['painter'], () => { throw new Error('no'); })).toThrow('no');
    const first = memo(['painter'], () => ({}));
    first.release();
    expect(memo(['painter'], () => ({})).value).not.toBe(first.value);
  });

  it('counts a second release of one hold once', () => {
    const memo = entryMemo<object>();
    const a = memo(['painter'], () => ({}));
    const b = memo(['painter'], () => ({}));
    a.release();
    a.release();
    expect(memo(['painter'], () => ({})).value).toBe(b.value);
  });
});
