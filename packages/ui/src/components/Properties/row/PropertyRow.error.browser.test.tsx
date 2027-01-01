import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PropertyField, PropertyList, PropertyRow, RowScope } from '@weasel-js/ui/components/Properties';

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
