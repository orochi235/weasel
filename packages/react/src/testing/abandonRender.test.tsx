import { useLayoutEffect } from 'react';
import { describe, expect, it } from 'vitest';
import { renderThenAbandon } from './abandonRender';

describe('renderThenAbandon', () => {
  it.each<[string, unknown, unknown]>([
    ['different values', 1, 2],
    ['equal values', false, false],
    ['NaN', Number.NaN, Number.NaN],
  ])('commits the first render and abandons the second, for %s', (_, a, b) => {
    const rendered: unknown[] = [];
    const committed: unknown[] = [];
    function View({ value, n }: { value: unknown; n: number }) {
      rendered.push(n);
      useLayoutEffect(() => { committed.push(n); });
      return <span data-value={String(value)} />;
    }
    let n = 0;
    renderThenAbandon(a, b, (value) => <View value={value} n={n++} />);
    expect(committed).toEqual([0]);
    expect(rendered).toContain(1);
  });
});
