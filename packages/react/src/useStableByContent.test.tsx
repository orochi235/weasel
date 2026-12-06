import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sameList } from '@weasel-js/registry';
import { useStableByContent } from './useStableByContent';

const signed: number[] = [];
function SignedProbe({ value }: { value: number }): null {
  signed.push(useStableByContent(value, Object.is));
  return null;
}

describe('useStableByContent', () => {
  it('keeps the committed identity while the content is equal', () => {
    const seen: (readonly number[])[] = [];
    function Probe({ list }: { list: readonly number[] }): null {
      seen.push(useStableByContent(list, sameList));
      return null;
    }
    const first = [1, 2];
    const { rerender } = render(<Probe list={first} />);
    rerender(<Probe list={[1, 2]} />);
    expect(seen[1]).toBe(first);
    const changed = [1, 3];
    rerender(<Probe list={changed} />);
    expect(seen[2]).toBe(changed);
  });

  it('hands back -0 after 0 when the comparator tells them apart', () => {
    signed.length = 0;
    const { rerender } = render(<SignedProbe value={0} />);
    rerender(<SignedProbe value={-0} />);
    expect(Object.is(signed[1], -0)).toBe(true);
  });
});
