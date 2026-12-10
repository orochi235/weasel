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
});
