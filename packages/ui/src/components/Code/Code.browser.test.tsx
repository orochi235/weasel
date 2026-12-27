import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Code } from '@weasel-js/ui/components/Code';

const FACE = 'Noto Sans Mono ExtraCondensed';

beforeAll(() => document.fonts.load(`16px "${FACE}"`));

afterEach(cleanup);

/** The size a `<Code>` is drawn at in text of `px`, as a share of it. */
function shareAt(px: number): number {
  const { container } = render(<p style={{ fontSize: px }}><Code>x</Code></p>);
  return parseFloat(getComputedStyle(container.querySelector('code')!).fontSize) / px;
}

describe('Code in running text', () => {
  it.each([9, 11, 12, 13])('is nine tenths of text at %ipx', (px) => expect(shareAt(px)).toBeCloseTo(0.9, 3));

  it.each([14, 15, 18, 23])('is the size of text at %ipx', (px) => expect(shareAt(px)).toBeCloseTo(1, 3));

  it('grows with the text between 13px and 14px, never past it', () => {
    const shares = [13, 13.25, 13.5, 13.75, 14].map(shareAt);
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
    expect(shares.at(-1)).toBeCloseTo(1, 3);
  });

  it('keeps a size it is given, whatever the text around it', () => {
    const { container } = render(<p style={{ fontSize: 23 }}><Code size="sm">x</Code></p>);
    expect(getComputedStyle(container.querySelector('code')!).fontSize).toBe('13px');
  });

  it('is set in the bundled face', () => {
    const { container } = render(<p style={{ fontSize: 20 }}><Code variant="plain">mmmmmmmmmm</Code></p>);
    const code = container.querySelector('code')!;
    expect(getComputedStyle(code).fontFamily).toMatch(new RegExp(`^"?${FACE}"?,`));
    // Half an em to a character, narrower than any system mono.
    expect(code.getBoundingClientRect().width).toBeCloseTo(100, 1);
  });
});
