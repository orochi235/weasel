import { act, cleanup, render, screen, within } from '@testing-library/react';
import { useLayoutEffect, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { defineTheme } from '@weasel-js/theme';
import { ThemeProvider } from '@weasel-js/theme/react';

const { Colors, Text } = await import('./Foundations.stories');

const style = document.createElement('style');
document.head.append(style);
const paint = (hex: string) => {
  style.textContent = `[data-wzl-theme="t"] [data-wzl-mode] { --wzl-fg: ${hex}; }`;
};

/** Writes `css` into the head in a layout effect, which runs after its children's, as a provider applying its theme
 *  at mount does. */
function AppliesAtMount({ css, children }: { css: string; children: ReactNode }) {
  useLayoutEffect(() => {
    const sheet = document.createElement('style');
    sheet.textContent = css;
    document.head.append(sheet);
    return () => sheet.remove();
  }, [css]);
  return <>{children}</>;
}

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-wzl-theme');
  document.documentElement.removeAttribute('data-wzl-variant');
});

describe('Foundations Colors story', () => {
  it('lists every color token the theme declares', () => {
    render(<>{Colors.render!({} as never, {} as never)}</>);
    for (const token of ['--wzl-surface-popover', '--wzl-line-strong', '--wzl-glass-tint']) {
      expect(screen.getByText(token, { selector: 'code' })).toBeInTheDocument();
    }
  });

  it('reads its values again when the theme changes', async () => {
    paint('#111111');
    document.documentElement.setAttribute('data-wzl-theme', 't');
    render(<>{Colors.render!({} as never, {} as never)}</>);
    expect(screen.getAllByText('#111111').length).toBeGreaterThan(0);
    paint('#222222');
    await act(async () => {
      document.documentElement.setAttribute('data-wzl-variant', '1');
      await Promise.resolve();
    });
    expect(screen.getAllByText('#222222').length).toBeGreaterThan(0);
  });

  it('reads its values again when a stylesheet in the head is rewritten', async () => {
    paint('#333333');
    document.documentElement.setAttribute('data-wzl-theme', 't');
    render(<>{Colors.render!({} as never, {} as never)}</>);
    expect(screen.getAllByText('#333333').length).toBeGreaterThan(0);
    await act(async () => {
      paint('#444444');
      await Promise.resolve();
    });
    expect(screen.getAllByText('#444444').length).toBeGreaterThan(0);
  });

  it('shows the provided theme in both modes, over the built-in theme’s mode rules', async () => {
    const builtIn = document.createElement('style');
    builtIn.textContent = '[data-wzl-mode="dark"], [data-wzl-mode="light"] { --wzl-accent-base: #5b63c9; }';
    document.head.append(builtIn);
    try {
      const theme = defineTheme({ name: 'other', pins: { 'accent-base': '#123456' } });
      render(<ThemeProvider theme={theme}>{Colors.render!({} as never, {} as never)}</ThemeProvider>);
      await act(async () => { await Promise.resolve(); });
      const row = screen.getByText('--wzl-accent-base', { selector: 'code' }).parentElement!;
      expect(within(row).getAllByText('#123456')).toHaveLength(2);
    } finally {
      builtIn.remove();
    }
    // A whole theme built and every token resolved in both modes through jsdom's CSS: 2.4 s alone, past 5 s under a full run's load.
  }, 15_000);
});

describe('Foundations stories under a theme applied at mount', () => {
  it('read the colors the theme applies', async () => {
    render(<AppliesAtMount css="[data-wzl-mode] { --wzl-fg: #555555; }">{Colors.render!({} as never, {} as never)}</AppliesAtMount>);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getAllByText('#555555')).toHaveLength(2);
  });

  it('read the faces the theme applies', async () => {
    render(<AppliesAtMount css=':root { --wzl-font-ui: "Late Face", sans-serif; }'>{Text.render!({} as never, {} as never)}</AppliesAtMount>);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText('"Late Face", sans-serif')).toBeInTheDocument();
  });
});

describe('Foundations Text story', () => {
  it('sets its size scale at the theme’s font-size tokens', () => {
    render(<>{Text.render!({} as never, {} as never)}</>);
    const sample = screen.getByText('Type set at --wzl-font-size-md');
    expect(sample.style.fontSize).toBe('var(--wzl-font-size-md)');
  });

  it('lists the steps of the size scale, and shows inline code\'s relative size with the code face instead', () => {
    render(<>{Text.render!({} as never, {} as never)}</>);
    const steps = screen.getAllByText(/^Type set at/).map((el) => el.textContent!.replace('Type set at --wzl-font-size-', ''));
    expect(steps).toEqual(['2xs', 'xs', 'sm', 'md', 'lg', 'xl']);
    const card = screen.getByText('--wzl-font-code', { selector: 'code' }).closest<HTMLElement>('[style]')!;
    expect(within(card).getByText('inline code', { selector: 'code' })).toBeInTheDocument();
  });

  it('samples each face in its own token and names the face the token holds', () => {
    const faces = document.createElement('style');
    faces.textContent = ':root { --wzl-font-ui: "Ui Face", sans-serif; --wzl-font-display: "Display Face", serif; }';
    document.head.append(faces);
    try {
      render(<>{Text.render!({} as never, {} as never)}</>);
      const card = (token: string) => screen.getByText(token, { selector: 'code' }).closest<HTMLElement>('[style]')!;
      expect(card('--wzl-font-display').style.fontFamily).toBe('var(--wzl-font-display)');
      expect(within(card('--wzl-font-ui')).getByText('"Ui Face", sans-serif')).toBeInTheDocument();
      expect(within(card('--wzl-font-display')).getByText('"Display Face", serif')).toBeInTheDocument();
      expect(screen.queryByText(/Oswald|Inter/)).toBeNull();
    } finally {
      faces.remove();
    }
  });
});
