import '@weasel-js/theme/tokens.css';
import '../styles.less';
import { cleanup, render } from '@testing-library/react';
import { weaselTheme } from '@weasel-js/theme';
import { ThemeProvider } from '@weasel-js/theme/react';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import type { ReactElement } from 'react';
import { afterEach, expect, test } from 'vitest';
import { Overview, Palette } from './Interstellar.stories';

afterEach(cleanup);

test.each<[string, { render?: unknown }]>([
  ['Overview', Overview],
  ['Palette', Palette],
])('%s keeps every swatch inside a 280px preview', (_, story) => {
  const { container } = render(
    <div style={{ width: 280 }}>
      <ThemeProvider theme={weaselTheme}>{(story.render as () => ReactElement)()}</ThemeProvider>
    </div>,
    { wrapper: withIcons },
  );
  const page = container.querySelector('.lk-theme-doc--page') as HTMLElement;
  const { paddingRight } = getComputedStyle(page);
  const edge = page.getBoundingClientRect().right - Number.parseFloat(paddingRight);
  const swatches = [...container.querySelectorAll('.lk-theme-doc__swatch')];
  expect(swatches.length).toBeGreaterThan(0);
  expect(page.getBoundingClientRect().width).toBeLessThanOrEqual(280);
  for (const swatch of swatches)
    expect(swatch.getBoundingClientRect().right).toBeLessThanOrEqual(edge + 0.5);
});
