import { fireEvent, render, screen } from '@testing-library/react';
import { resolveTheme, type TokenName, weaselTheme } from '@weasel-js/theme';
import { ThemeProvider } from '@weasel-js/theme/react';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { Overview, Palette } from './Interstellar.stories';
import { interstellarTheme } from './interstellar';

type Draw = { render?: unknown };

/** `story` as forge shows it: inside a page in a theme of its own. */
function draw(story: Draw): HTMLElement {
  const page = (story.render as () => ReactElement)();
  const { container } = render(
    <ThemeProvider theme={weaselTheme} selection={{ mode: 'light' }}>
      {page}
    </ThemeProvider>,
    { wrapper: withIcons },
  );
  return container;
}

describe('the Interstellar page', () => {
  it.each<[string, Draw]>([
    ['Overview', Overview],
    ['Palette', Palette],
  ])('draws %s in the dark theme it documents, whatever theme is around it', (_, story) => {
    const container = draw(story);
    const page = container.querySelector('.lk-theme-doc--page');
    const themed = page?.closest('[data-wzl-theme]');
    expect(themed?.getAttribute('data-wzl-theme')).toBe(interstellarTheme.name);
    expect(themed?.getAttribute('data-wzl-mode')).toBe('dark');
    const resolved = resolveTheme(interstellarTheme, { mode: 'dark' });
    const shown = [...container.querySelectorAll('.lk-theme-doc__swatch')].map((swatch) => [
      swatch.querySelector('.lk-theme-doc__swatch-var')?.textContent,
      swatch.querySelector('.lk-theme-doc__swatch-value')?.textContent,
    ]);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown).toEqual(shown.map(([name]) => [name, resolved[name as TokenName]]));
  });

  it('passes a color list to `nebula` as it is in its sample', () => {
    draw(Overview);
    expect(screen.getByText(/^nebula=/).textContent).toBe('nebula={colors}');
  });

  it.each([
    ['Opacity', 'input[type="range"]', '0.2'],
    ['Fill', 'input[type="color"]', '#00ff00'],
    ['Stroke', 'input[type="color"]', '#0000ff'],
    ['Name', 'input', 'Renamed'],
  ])('keeps an edit to %s in the live panel', (label, selector, value) => {
    draw(Overview);
    const field = () => screen.getByLabelText<HTMLInputElement>(label, { selector });
    fireEvent.input(field(), { target: { value } });
    fireEvent.change(field(), { target: { value } });
    fireEvent.blur(field());
    expect(field().value).toBe(value);
  });

  it('keeps a toggle of Visible in the live panel', () => {
    draw(Overview);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Visible' }));
    expect(screen.getByRole('checkbox', { name: 'Visible' })).not.toBeChecked();
  });
});
