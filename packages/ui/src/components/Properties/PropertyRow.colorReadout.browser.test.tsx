import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';
import { PropertyControl, PropertyRow, RowScope } from '@weasel-js/ui/components/Properties';

// Where an inline color row puts its readout is a grid placement question, so only a real browser can answer it.

afterEach(cleanup);

const box = (el: Element) => el.getBoundingClientRect();
const readout = () => document.querySelector('[data-row-readout]')!;

function row(control: ReactNode, error?: string) {
  const r = <PropertyRow label="Ink" variant="color" readout="50%">{control}</PropertyRow>;
  return <div style={{ width: 280 }}>{error ? <RowScope error={error}>{r}</RowScope> : r}</div>;
}

test.each([
  ['a native swatch', () => <input type="color" defaultValue="#ff0000" />, undefined],
  ['a native swatch with an error', () => <input type="color" defaultValue="#ff0000" />, 'too red'],
  ['a color field with alpha', () => <PropertyControl kind="color" name="Ink" value="#ff0000" alpha={0.5} onChange={() => {}} />, undefined],
  ['a control that is no color input', () => <div data-testid="custom" style={{ width: 30, height: 16 }} />, undefined],
] as const)('an inline color row with %s puts its readout on the label line, after the control', (_, control, error) => {
  render(row(control(), error));
  const label = screen.getByText('Ink');
  const swatch = (document.querySelector('input[type="color"]') ?? document.querySelector('[data-testid="custom"]')
    ?? document.querySelector('[data-property-row] button'))!;
  const out = box(readout());
  expect(Math.abs(out.top + out.height / 2 - (box(label).top + box(label).height / 2))).toBeLessThan(8);
  expect(out.left).toBeGreaterThanOrEqual(box(swatch).right - 0.5);
  if (error) expect(box(screen.getByRole('alert')).top).toBeGreaterThanOrEqual(out.bottom - 0.5);
});

test('an inline color row with no readout gains no third column', () => {
  render(<div style={{ width: 280 }}><PropertyRow label="Ink" variant="color"><input type="color" /></PropertyRow></div>);
  const rowEl = document.querySelector('[data-property-row]')!;
  expect(getComputedStyle(rowEl).gridTemplateColumns.trim().split(/\s+/)).toHaveLength(2);
});
