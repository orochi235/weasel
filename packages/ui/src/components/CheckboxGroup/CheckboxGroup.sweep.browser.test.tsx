import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CheckboxGroup } from './CheckboxGroup';
import { ToggleChips } from '../ToggleChips/ToggleChips';

afterEach(cleanup);

it.each([CheckboxGroup, ToggleChips])('suppresses touch scrolling only on sweepable choices (%#)', (Group) => {
  const { container } = render(
    <Group
      aria-label="Choices"
      items={[{ value: 'a', label: 'Usable' }, { value: 'b', label: 'Disabled', disabled: true }]}
      value={[]}
      onChange={() => {}}
      sweep
    />,
  );
  const root = screen.getByRole('group', { name: 'Choices' });
  const usable = screen.getByText('Usable').closest('[data-sweep-index]')!;
  const disabled = screen.getByText('Disabled');
  const blocksScroll = (startingAt: Element) => {
    for (let el: Element | null = startingAt; el && el !== container; el = el.parentElement) {
      if (getComputedStyle(el).touchAction === 'none') return true;
    }
    return false;
  };
  expect(blocksScroll(root)).toBe(false);
  expect(blocksScroll(usable)).toBe(true);
  expect(blocksScroll(disabled)).toBe(false);
});
