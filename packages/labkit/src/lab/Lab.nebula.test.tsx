import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { colorAt, resolveTheme } from '@weasel-js/theme';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { interstellarTheme } from '../theme/interstellar';
import { Lab } from './Lab';

const bare: Instrument = {
  name: 'Bare',
  initialState: () => ({}),
  render: () => null,
};

const backdrop = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('[style]')]
    .map((el) => el.style.getPropertyValue('--wzl-backdrop'))
    .find(Boolean) ?? '';

describe('<Lab nebula>', () => {
  it('draws one blob per literal color', async () => {
    const { container } = await renderSettled(
      <Lab instruments={[bare]} mode="dark" nebula={['#ff0000', '#00ff00']} />,
      { wrapper: withIcons },
    );
    expect(backdrop(container).match(/radial-gradient/g)).toHaveLength(3);
  });

  it('resolves a theme ramp against the lab’s theme', async () => {
    const { container } = await renderSettled(
      <Lab instruments={[bare]} mode="dark" nebula={{ ramp: 'swatch' }} />,
      { wrapper: withIcons },
    );
    const sky = resolveTheme(interstellarTheme, { mode: 'dark' })['--wzl-swatch-sky'];
    expect(backdrop(container)).toContain(sky);
  });

  it('resolves a color source against the lab’s theme', async () => {
    const { container } = await renderSettled(
      <Lab instruments={[bare]} mode="dark" nebula={[{ ref: 'swatch', index: 2 }]} />,
      { wrapper: withIcons },
    );
    const ctx = {
      theme: interstellarTheme,
      resolved: resolveTheme(interstellarTheme, { mode: 'dark' }),
    };
    expect(backdrop(container)).toContain(`${colorAt({ ramp: 'swatch' }, 2, ctx)} 22%`);
  });

  it('counts a ramp only the lab’s theme declares against that theme', async () => {
    const theme = {
      ...interstellarTheme,
      tokens: {
        ...interstellarTheme.tokens,
        'aurora-sky': { type: 'color' as const, value: '#38bdf8' },
      },
      ramps: { ...interstellarTheme.ramps, aurora: ['sky'] },
    };
    const { container } = await renderSettled(
      <Lab instruments={[bare]} theme={theme} mode="dark" nebula={{ ramp: 'aurora' }} />,
      { wrapper: withIcons },
    );
    expect(backdrop(container).match(/radial-gradient/g)).toHaveLength(2);
  });
});
