/** jsdom resolves no custom property from a rule, so only a browser can say which faces a themed box declares. */
import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { weaselTheme } from '@weasel-js/theme';
import { ThemeProvider } from '@weasel-js/theme/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fontRule, fontTheme } from './fonts';

const GLOBALS = { fontFamily: 'inter', fontDisplay: 'lato', fontMono: 'jetbrains' };

/** The family `token` resolves to inside `box`, read through a probe's `font-family`, since a token may name another. */
function faceOf(box: Element, token: string): string {
  const probe = document.createElement('span');
  probe.style.fontFamily = `var(--wzl-${token})`;
  box.append(probe);
  const face = getComputedStyle(probe).fontFamily;
  probe.remove();
  return face;
}

let style: HTMLStyleElement | null = null;
afterEach(() => {
  cleanup();
  style?.remove();
  style = null;
});

/** A workshop story host: the font globals' rule at its scope, and a nested provider holding `theme` inside it. */
function hostWith(theme: typeof weaselTheme): Element {
  style = document.head.appendChild(document.createElement('style'));
  style.textContent = fontRule(GLOBALS, '#fg-host');
  const { container } = render(
    <div id="fg-host">
      <ThemeProvider theme={weaselTheme} selection={{ mode: 'light' }}>
        <ThemeProvider theme={theme} selection={{ mode: 'light' }}>
          <div data-probe="" />
        </ThemeProvider>
      </ThemeProvider>
    </div>,
  );
  return container.querySelector('[data-probe]')!;
}

describe('the font globals and a nested theme provider', () => {
  it("leave a box a story themes explicitly in its own theme's faces", () => {
    const box = hostWith(weaselTheme);
    expect(faceOf(box, 'font-ui')).toMatch(/^"?Oswald"?,/);
    expect(faceOf(box, 'font-display')).not.toMatch(/Lato/);
    expect(faceOf(box, 'font-mono')).not.toMatch(/JetBrains/);
  });

  it('reach a nested provider holding the published fontTheme, under its base name, slots, aliases and numeric face included', () => {
    const box = hostWith(fontTheme(weaselTheme, GLOBALS, weaselTheme.name));
    expect(faceOf(box, 'font-ui')).toMatch(/^"?Inter"?,/);
    expect(faceOf(box, 'font-display')).toMatch(/^"?Lato"?,/);
    expect(faceOf(box, 'font-mono')).toMatch(/^"JetBrains Mono",/);
    expect(faceOf(box, 'panel-title-font')).toMatch(/^"?Lato"?,/);
    expect(faceOf(box, 'stance-debug-title-font')).toMatch(/^"JetBrains Mono",/);
    expect(faceOf(box, 'font-numeric')).toMatch(/^"?Inter"?,/);
  });
});
