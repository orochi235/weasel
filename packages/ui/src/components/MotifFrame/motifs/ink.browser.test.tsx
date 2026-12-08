import { cssColorLiteral } from '@weasel-js/paint';
import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { DisclosureMark } from '@weasel-js/ui/components/Disclosure';
import { MotifFrame, stereo, tab, titlebar } from '@weasel-js/ui/components/MotifFrame';
import type { Motif } from '@weasel-js/ui/components/MotifFrame';

// What a control on a painted heading bar resolves its colors to is a cascade question only a browser answers.

afterEach(cleanup);

const BLACK = cssColorLiteral('rgb(0, 0, 0)');

/** A stand-in for a control on the bar that reads a theme color, as a ghost button reads `--wzl-fg`. */
const reads = (token: string) => <span data-testid={token} style={{ color: `var(${token})` } as CSSProperties} />;

describe('a painted heading bar', () => {
  it.each([
    ['tab', () => tab()],
    ['stereo', () => stereo({ side: 'top' })],
    ['titlebar', () => titlebar()],
  ] as [string, () => Motif][])('%s: draws a control reading the foreground in the title’s ink', (_, make) => {
    render(
      <MotifFrame title="Mix" motif={make()} tint={BLACK} actions={reads('--wzl-fg')}>
        x
      </MotifFrame>,
    );
    const title = document.getElementById(screen.getByRole('group').getAttribute('aria-labelledby')!)!;
    expect(getComputedStyle(screen.getByTestId('--wzl-fg')).color).toBe(getComputedStyle(title).color);
  });

  it('titlebar: gives a muted control a color on a theme’s gradient strip', () => {
    const vars = { '--wzl-titlebar-surface': 'linear-gradient(90deg, rgb(0, 0, 128), rgb(16, 132, 208))', '--wzl-titlebar-fg': 'rgb(255, 255, 255)' };
    render(
      <div style={vars as CSSProperties}>
        <MotifFrame title="Mix" motif={titlebar()} actions={<span style={{ color: 'rgb(255, 0, 0)' }}>{reads('--wzl-fg-muted')}</span>}>
          x
        </MotifFrame>
      </div>,
    );
    // An invalid mix would leave the control the red it inherits.
    expect(getComputedStyle(screen.getByTestId('--wzl-fg-muted')).color).not.toBe('rgb(255, 0, 0)');
  });

  it('titlebar: draws the fold mark’s sign in a color apart from its lozenge, on a white-inked strip', () => {
    const { container } = render(
      <div style={{ '--wzl-titlebar-fg': 'rgb(255, 255, 255)', '--wzl-fg-on-accent': 'rgb(255, 255, 255)' } as CSSProperties}>
        <MotifFrame title="Mix" motif={titlebar()} twisty={<DisclosureMark open />}>
          x
        </MotifFrame>
      </div>,
    );
    const [lozenge, sign] = container.querySelectorAll('svg > *');
    expect(getComputedStyle(sign!).stroke).not.toBe(getComputedStyle(lozenge!).fill);
  });
});
