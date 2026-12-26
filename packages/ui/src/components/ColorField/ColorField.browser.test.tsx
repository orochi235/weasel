import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { ColorField } from '@weasel-js/ui/components/ColorField';

afterEach(cleanup);

function readoutWidth(value: string): number {
  const { container } = render(<ColorField value={value} alpha onChange={() => {}} aria-label="Fill" />);
  const readout = container.querySelector('span[aria-hidden="true"]')!;
  expect(readout.textContent).toMatch(/^\d+%$/);
  const width = readout.getBoundingClientRect().width;
  cleanup();
  return width;
}

test('the opacity readout is as wide at 100% as at 5%, so the row after it holds still', () => {
  const full = readoutWidth('#112233ff');
  expect(full).toBeGreaterThan(0);
  expect(readoutWidth('#1122330d')).toBe(full);
  expect(readoutWidth('#112233fc')).toBe(full);
});

test.each(['none', 'active'] as const)('a swatch focused by keyboard is ringed by its chip, which does not clip it, forced colors %s', async (mode) => {
  await commands.forcedColors(mode);
  try {
    render(<ColorField value="#112233" onChange={() => {}} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill');
    const chip = input.parentElement!;
    expect(getComputedStyle(chip).outlineStyle).toBe('none');
    await userEvent.tab();
    expect(document.activeElement).toBe(input);
    const ring = getComputedStyle(chip);
    expect(ring.outlineStyle).toBe('solid');
    expect(parseFloat(ring.outlineWidth)).toBe(2);
    expect(parseFloat(ring.outlineOffset)).toBe(1);
  } finally {
    await commands.forcedColors('none');
  }
});

test.each([['mixed', { mixed: true }], ['unset', { unset: true }]] as const)('the checkerboard of a %s field dims as the field is disabled', (_, held) => {
  const { rerender } = render(<ColorField {...held} onChange={() => {}} aria-label="Fill" />);
  const chip = screen.getByLabelText('Fill').parentElement!;
  expect(getComputedStyle(chip, '::after').opacity).toBe('1');
  rerender(<ColorField {...held} disabled onChange={() => {}} aria-label="Fill" />);
  expect(getComputedStyle(chip, '::after').opacity).toBe('0.5');
});
