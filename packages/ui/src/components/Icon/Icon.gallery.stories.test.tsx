import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { defineTheme } from '@weasel-js/theme';
import { ThemeProvider } from '@weasel-js/theme/react';

const { BothModes } = await import('./Icon.gallery.stories');

afterEach(() => { cleanup(); });

describe('Icon BothModes story', () => {
  it('draws each panel in the selected theme, not only a mode', () => {
    const theme = defineTheme({ name: 'other', pins: { 'accent-base': '#123456' } });
    const view = render(<ThemeProvider theme={theme}>{BothModes.render!({} as never, {} as never)}</ThemeProvider>);
    const panels = [...view.container.querySelectorAll('[data-wzl-mode="light"], [data-wzl-mode="dark"]')].slice(1);
    expect(panels.map((p) => [p.getAttribute('data-wzl-theme'), p.getAttribute('data-wzl-mode')])).toEqual([
      ['other', 'light'],
      ['other', 'dark'],
    ]);
  });
});
