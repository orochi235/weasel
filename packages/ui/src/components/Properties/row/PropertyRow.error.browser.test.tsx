import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PropertyControl, PropertyField, PropertyList, PropertyRow, RowScope } from '@weasel-js/ui/components/Properties';

// Where a row's message lands is a layout question, so only a real browser can answer it.

afterEach(cleanup);

const box = (el: Element) => el.getBoundingClientRect();

test.each([
  ['an inline number row', 'number'],
  ['a color row', 'color'],
  ['a block number row', 'block'],
] as const)('%s puts its message under its control, across the row', (_, kind) => {
  render(
    <div style={{ width: 260 }}>
      <PropertyList>
        {kind === 'color' ? (
          <RowScope error="too red">
            <PropertyField kind="color" label="Ink" value="#ff0000" onChange={() => {}} />
          </RowScope>
        ) : (
          <RowScope error="too small">
            <PropertyField
              kind="number"
              layout={kind === 'block' ? 'block' : 'inline'}
              label="Gap"
              value={1}
              onChange={() => {}}
            />
          </RowScope>
        )}
      </PropertyList>
    </div>,
  );
  const message = screen.getByRole('alert');
  const row = message.parentElement as HTMLElement;
  const control = row.querySelector('input') as HTMLElement;
  const label = row.firstElementChild as HTMLElement;
  expect(box(message).top).toBeGreaterThanOrEqual(box(control).bottom - 0.5);
  expect(box(message).left).toBeCloseTo(box(label).left, 0);
  expect(getComputedStyle(message).color).not.toBe(getComputedStyle(label).color);
});

test.each([
  ['inline', undefined],
  ['block', 'block'],
] as const)('a %s color row with an opacity track puts its message below every part of the field', (_, layout) => {
  render(
    <div style={{ width: 260 }}>
      <PropertyList>
        <RowScope error="too red">
          <PropertyField kind="color" label="Ink" value="#ff0000" alpha={0.5} layout={layout} onChange={() => {}} />
        </RowScope>
      </PropertyList>
    </div>,
  );
  const message = screen.getByRole('alert');
  const row = message.parentElement as HTMLElement;
  const parts = [...row.querySelectorAll('input')];
  expect(parts.length).toBeGreaterThan(1);
  for (const part of parts) expect(box(message).top).toBeGreaterThanOrEqual(box(part).bottom - 0.5);
});

test('a native control keeps the row name and receives its error as a description', () => {
  render(<RowScope error="Needs a name"><PropertyRow label="Name"><input /></PropertyRow></RowScope>);
  const control = screen.getByRole('textbox', { name: 'Name' });
  expect(control).toHaveAccessibleDescription('Needs a name');
  expect(control).toHaveAttribute('aria-invalid', 'true');
});

test('a nested property in a readout has its own reset and validation state', () => {
  render(
    <RowScope error="Outer error" onReset={() => {}}>
      <PropertyRow label="Outer" group readout={<PropertyField kind="number" label="Nested" value={2} onChange={() => {}} />}>
        <input aria-label="Outer" />
      </PropertyRow>
    </RowScope>,
  );
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: /reset/i })).toHaveLength(1);
  expect(screen.getByRole('spinbutton', { name: 'Nested' })).not.toHaveAttribute('aria-invalid');
});

test('a paired readout leaves the inline color track in the row grid', () => {
  render(
    <div style={{ width: 280 }}>
      <PropertyRow label="Ink" variant="color" readout="50%" pairReadout>
        <PropertyControl kind="color" name="Ink" value="#ff0000" alpha={0.5} onChange={() => {}} />
      </PropertyRow>
    </div>,
  );
  const track = screen.getByRole('slider', { name: 'Ink opacity' });
  const row = track.closest('[data-property-row]')!;
  expect(track.parentElement?.parentElement).toBe(row);
  expect(box(track).width).toBeGreaterThan(box(row).width / 2);
});

test('a block color row gives its opacity percentage space after the track', () => {
  render(
    <div style={{ width: 240 }}>
      <PropertyField kind="color" label="Ink" value="#ff0000" layout="block" alpha={0.5} onChange={() => {}} />
    </div>,
  );
  const track = screen.getByRole('slider', { name: 'Ink opacity' });
  const percentage = track.nextElementSibling!;
  expect(box(track).right).toBeLessThanOrEqual(box(percentage).left);
});

test('an inline read-only value wraps below a label that leaves too little room', () => {
  render(
    <div style={{ width: 150 }}>
      <PropertyField kind="number" label="Vertical displacement" value={1234567.89} unit="mm" readOnly layout="inline" onChange={() => {}} />
    </div>,
  );
  const output = document.querySelector('output')!;
  const row = output.closest('[data-property-row]')!;
  expect(box(output).top).toBeGreaterThanOrEqual(box(screen.getByText('Vertical displacement')).bottom);
  expect(box(output).right).toBeLessThanOrEqual(box(row).right);
});
