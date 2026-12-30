import { resolve } from 'node:path';
import { act, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { useRef, type ReactNode } from 'react';
import { FitScope, useFitScope } from '../FitLabel/FitLabel';
import { afterEach, expect, it, vi } from 'vitest';
import { readModuleCss } from '../../testing/readModuleCss';
import { KeyBank } from './KeyBank';
import { KeyCap } from './Keycap';
import type { KeySpellings } from './legendFit';
import { measureLegend } from './legendMeasure';

vi.mock('./legendMeasure', async (actual) => {
  const mod = await actual<typeof import('./legendMeasure')>();
  return { ...mod, measureLegend: vi.fn(mod.measureLegend) };
});

afterEach(() => vi.restoreAllMocks());

it('leaves keys on their first spelling at full size, logging nothing, where text cannot be measured', () => {
  const error = vi.spyOn(console, 'error');
  const { container } = render(
    <KeyBank wrap>
      <KeyCap label="Insert" />
      <KeyCap label="PgUp" />
    </KeyBank>,
  );
  expect([...container.querySelectorAll('kbd')].map((k) => k.textContent)).toEqual(['Insert', 'PgUp']);
  expect(container.querySelector('[data-wrapped]')).toBeNull();
  expect(container.firstElementChild?.getAttribute('style')).toBeNull();
  expect(error).not.toHaveBeenCalled();
});

it('starts a bank\'s legends at full size, so a nested bank with nothing to shrink does not take its parent\'s scale', () => {
  // jsdom resolves no custom property, so the rule is read off the sheet; KeyBank.browser.test.tsx renders it.
  const sheet = readModuleCss(resolve(__dirname, 'Keycaps.module.css')).replace(/\/\*[\s\S]*?\*\//g, '');
  const bank = /:where\(\.bank\)\s*\{([^}]*)\}/.exec(sheet)?.[1] ?? '';
  expect(bank).toMatch(/--key-legend-scale:\s*1;/);
});

it('prints a legend written on two lines on two lines, measured or not', () => {
  const { container } = render(
    <>
      <KeyBank wrap><KeyCap label={'Page\nUp'} /></KeyBank>
      <KeyCap label={'Page\nUp'} />
    </>,
  );
  expect([...container.querySelectorAll('kbd')].map((k) => k.hasAttribute('data-wrapped'))).toEqual([true, true]);
});

it('keeps a single-line legend on one line, as the fit measures it', () => {
  const sheet = readModuleCss(resolve(__dirname, 'Keycaps.module.css')).replace(/\/\*[\s\S]*?\*\//g, '');
  const key = /\}\s*\.key\s*\{([^}]*)\}/.exec(sheet)?.[1] ?? '';
  expect(key).toMatch(/white-space:\s*nowrap;/);
});

it('measures a fixed key again when its class or style changes its type', () => {
  const tree = (className: string, fontFamily: string) => (
    <KeyBank><KeyCap label="A" className={className} style={{ fontFamily }} /></KeyBank>
  );
  const { rerender } = render(tree('narrow', 'serif'));
  const calls = () => vi.mocked(measureLegend).mock.calls.length;
  const first = calls();
  rerender(tree('wide', 'serif'));
  const afterClass = calls();
  rerender(tree('wide', 'monospace'));
  expect([afterClass > first, calls() > afterClass]).toEqual([true, true]);
});

function Scope({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const fit = useFitScope(ref, { scale: { min: 0.5, property: '--other-scale' } });
  return <FitScope value={fit}><div ref={ref}>{children}</div></FitScope>;
}

it('fits a key only in a bank: not in a generic fit scope outside one, and in its bank under one nested inside', () => {
  const { container } = render(
    <>
      <Scope><KeyCap label="Backspace" fixed /></Scope>
      <KeyBank><Scope><KeyCap label="Backspace" fixed /></Scope></KeyBank>
    </>,
  );
  expect([...container.querySelectorAll('kbd')].map((k) => k.hasAttribute('data-banked'))).toEqual([false, true]);
  expect(vi.mocked(measureLegend).mock.calls.map(([el]) => el)).not.toContain(container.querySelector('kbd'));
});

it('drops a fitted spelling its options no longer allow, before anything measures it again', () => {
  const measured = vi.mocked(measureLegend);
  const tree = (wrap: boolean, spellings: KeySpellings) => (
    <KeyBank wrap={wrap} spellings={spellings}><KeyCap label="PgUp" fixed /></KeyBank>
  );
  const printed = (container: HTMLElement) => container.querySelector('kbd')!.textContent;
  for (const [wrap, spellings] of [[false, { PgUp: ['Pg\nUp'] }], [true, { PgUp: ['Up'] }]] as const) {
    measured.mockReturnValue({ label: 'Pg\nUp', shared: false, scale: 0.8 });
    const { container, rerender, unmount } = render(tree(true, { PgUp: ['Pg\nUp'] }));
    expect(printed(container)).toBe('Pg\nUp');
    measured.mockReturnValue(null);
    rerender(tree(true, { PgUp: ['Pg\nUp'] }));
    expect(printed(container)).toBe('Pg\nUp');
    rerender(tree(wrap, spellings));
    expect(printed(container)).toBe('PgUp');
    unmount();
  }
});

it('shares a bank’s scale with its fixed and unfixed keys in a portal into another bank', async () => {
  vi.mocked(measureLegend).mockImplementation((el) => {
    const label = el.querySelector('[data-legend]')!.getAttribute('data-legend')!;
    if (label === 'PgDn') return { label: 'Pg\nDn', shared: false, scale: 0.8 };
    return { label, shared: true, scale: label === 'PageUp' ? 0.7 : 0.9 };
  });
  const destination = render(<KeyBank><div data-destination><KeyCap label="End" fixed /></div></KeyBank>);
  const target = destination.container.querySelector('[data-destination]')!;
  const { container, unmount } = render(
    <KeyBank wrap>
      <KeyCap label="Home" fixed />
      {createPortal(
        <><KeyCap label="PageUp" fixed /><KeyCap label="Insert" /><KeyCap label="PgDn" fixed /></>,
        target,
      )}
    </KeyBank>,
  );
  await act(async () => {});
  const property = '--key-legend-scale';
  expect((container.firstElementChild as HTMLElement).style.getPropertyValue(property)).toBe('0.7');
  const keys = [...target.querySelectorAll('kbd')].slice(1);
  expect((destination.container.firstElementChild as HTMLElement).style.getPropertyValue(property)).toBe('0.9');
  expect(keys.slice(0, 2).map((key) => key.style.getPropertyValue(property))).toEqual(['0.7', '0.7']);
  expect(keys[2]?.querySelector('span')?.style.getPropertyValue(property)).toBe('0.8');
  unmount();
  expect(keys.map((key) => key.style.getPropertyValue(property))).toEqual(['', '', '']);
});
