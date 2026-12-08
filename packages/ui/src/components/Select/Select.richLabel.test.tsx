import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Select } from './Select';

afterEach(cleanup);

const swatch = <svg aria-hidden="true" width={10} height={10} />;

function openList() {
  const trigger = screen.getByRole('button', { name: /Color/ });
  act(() => trigger.focus());
  act(() => { fireEvent.keyDown(trigger, { key: 'ArrowDown' }); });
  act(() => { fireEvent.keyUp(trigger, { key: 'ArrowDown' }); });
}

describe('an option whose label is an icon alone', () => {
  it('is named by its textValue in the list and in the trigger', () => {
    render(
      <Select
        aria-label="Color"
        defaultSelectedKey="r"
        options={[{ value: 'r', label: swatch, textValue: 'Red' }, { value: 'g', label: 'Green' }]}
      />,
    );
    expect(screen.getByRole('button', { name: /Red/ })).toBeTruthy();
    openList();
    expect(screen.getByRole('option', { name: 'Red' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Green' })).toBeTruthy();
  });

  it('is named by its textValue, not its description, when it has one', () => {
    render(
      <Select aria-label="Color" options={[{ value: 'r', label: swatch, textValue: 'Red', description: 'Warm' }]} />,
    );
    openList();
    const red = screen.getByRole('option', { name: 'Red' });
    expect(red).toHaveAccessibleDescription('Warm');
  });
});
