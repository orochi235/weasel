import { describe, it, expect } from 'vitest';
import { createTraceRing, type TraceRing } from '@weasel-js/routing';
import { followRing } from './followRing';

describe('followRing back on a ring it followed before', () => {
  function setup() {
    const a = createTraceRing<string>(50, true), b = createTraceRing<string>(50, true);
    let current: TraceRing<string> = a;
    const followed = followRing(() => current);
    const to = (r: TraceRing<string>) => { current = r; followed.sync(); };
    return { a, b, followed, to };
  }

  it('hands each cursor only what it has not read, whether up to date, lagging or fresh', () => {
    const { a, b, followed, to } = setup();
    a.push('a1');
    a.push('a2');
    const lagging = followed.since(0).cursor - 1;
    to(b);
    b.push('b1');
    const upToDate = followed.since(0).cursor;
    const inB = upToDate - 1;
    to(a);
    expect(followed.since(upToDate).entries).toEqual([]);
    a.push('a3');
    expect(followed.since(upToDate).entries).toEqual(['a3']);
    expect(followed.since(inB).entries).toEqual(['a3']);
    expect(followed.since(lagging).entries).toEqual(['a2', 'a3']);
    expect(followed.since(0).entries).toEqual(['a1', 'a2', 'a3']);
    const next = followed.since(upToDate).cursor;
    expect(next).toBeGreaterThan(upToDate);
    expect(followed.since(next).entries).toEqual([]);
  });

  it('delivers once what the ring recorded while the follower was away', () => {
    const { a, b, followed, to } = setup();
    a.push('a1');
    expect(followed.since(0).entries).toEqual(['a1']);
    to(b);
    const cursor = followed.since(0).cursor;
    a.push('a2');
    to(a);
    const slice = followed.since(cursor);
    expect(slice.entries).toEqual(['a2']);
    expect(followed.since(slice.cursor).entries).toEqual([]);
  });
});
