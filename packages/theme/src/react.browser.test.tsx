/** jsdom resolves no custom property from a rule, so only a browser can say what a child's layout effect reads. */
import { cleanup, render } from '@testing-library/react';
import React, { useLayoutEffect, useRef } from 'react';
import { afterEach, expect, test } from 'vitest';
import { __resetThemeSheet } from './apply/applyTheme';
import { defineTheme } from './model/theme';
import { ThemeProvider } from './react';

afterEach(() => {
  cleanup();
  __resetThemeSheet();
});

const first = defineTheme({ name: 'measured', pins: { 'probe-gap': '11px' } });
const second = defineTheme({ name: 'measured-next', pins: { 'probe-gap': '22px' } });

test("a child's layout effect reads the provider's theme, on mount and after a change", () => {
  const seen: string[] = [];
  function Child({ theme }: { theme: string }) {
    const ref = useRef<HTMLSpanElement>(null);
    useLayoutEffect(() => {
      seen.push(getComputedStyle(ref.current!).getPropertyValue('--wzl-probe-gap').trim());
    }, [theme]);
    return <span ref={ref} />;
  }
  const { rerender } = render(<ThemeProvider theme={first}><Child theme="first" /></ThemeProvider>);
  rerender(<ThemeProvider theme={second}><Child theme="second" /></ThemeProvider>);
  expect(seen).toEqual(['11px', '22px']);
});

test('the early hold is let go once the provider applies to its wrapper', async () => {
  const { unmount } = render(<ThemeProvider theme={first}><span /></ThemeProvider>);
  await Promise.resolve();
  unmount();
  const rules = document.adoptedStyleSheets.flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join('\n');
  expect(rules).not.toContain('11px');
});
