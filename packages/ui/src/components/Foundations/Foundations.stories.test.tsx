import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';

const { Colors } = await import('./Foundations.stories');

const style = document.createElement('style');
document.head.append(style);
const paint = (hex: string) => {
  style.textContent = `[data-wzl-theme="t"] [data-wzl-mode] { --wzl-fg: ${hex}; }`;
};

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
});
