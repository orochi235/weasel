/** jsdom resolves no custom property from a rule, so only a browser can say what a child's layout effect reads. */
import { cleanup, render } from '@testing-library/react';
import { Activity, useLayoutEffect, useRef } from 'react';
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

test('the rule leaves the sheet when the provider unmounts', async () => {
  const { unmount } = render(<ThemeProvider theme={first}><span /></ThemeProvider>);
  await Promise.resolve();
  unmount();
  const rules = document.adoptedStyleSheets.flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join('\n');
  expect(rules).not.toContain('11px');
});

/** A child reading `--wzl-probe-gap` in its first layout effect, into `seen`. */
function Measure({ seen }: { seen: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    seen.push(getComputedStyle(ref.current!).getPropertyValue('--wzl-probe-gap').trim());
  }, [seen]);
  return <span ref={ref} />;
}

test("a child's first layout effect reads its own provider's theme while another of the same name is mounted", () => {
  const seen: string[] = [];
  const preview = (gap: string) => defineTheme({ name: 'preview', pins: { 'probe-gap': gap } });
  render(<ThemeProvider theme={preview('11px')}><span /></ThemeProvider>);
  render(<ThemeProvider theme={preview('22px')}><Measure seen={seen} /></ThemeProvider>);
  expect(seen).toEqual(['22px']);
});

test("a child's first layout effect reads its provider's theme inside a shadow root", () => {
  const seen: string[] = [];
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const mount = shadow.appendChild(document.createElement('div'));
  const { unmount } = render(<ThemeProvider theme={defineTheme({ name: 'shadowed', pins: { 'probe-gap': '22px' } })}><Measure seen={seen} /></ThemeProvider>, { container: mount });
  expect(seen).toEqual(['22px']);
  unmount();
  host.remove();
});

test("a child's first layout effect reads its provider's theme in another document", () => {
  const seen: string[] = [];
  const frame = document.body.appendChild(document.createElement('iframe'));
  const mount = frame.contentDocument!.body.appendChild(frame.contentDocument!.createElement('div'));
  const { unmount } = render(<ThemeProvider theme={defineTheme({ name: 'popped', pins: { 'probe-gap': '22px' } })}><Measure seen={seen} /></ThemeProvider>, { container: mount });
  expect(seen).toEqual(['22px']);
  unmount();
  frame.remove();
});

test("a revealed Activity's child reads the theme in its layout effect, first rendered hidden or not", () => {
  const seen: string[] = [];
  const theme = defineTheme({ name: 'revealed', pins: { 'probe-gap': '22px' } });
  const view = (mode: 'visible' | 'hidden') => <Activity mode={mode}><ThemeProvider theme={theme}><Measure seen={seen} /></ThemeProvider></Activity>;
  const { rerender } = render(view('hidden'));
  rerender(view('visible'));
  rerender(view('hidden'));
  rerender(view('visible'));
  expect(seen).toEqual(['22px', '22px']);
});
