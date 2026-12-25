import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { SegmentedBar } from './SegmentedBar';
import { ToggleChips } from '../ToggleChips/ToggleChips';
import { CheckboxGroup } from '../CheckboxGroup/CheckboxGroup';

const ITEMS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
];

const noop = (): void => {};

/** Each control that sweeps, drawn with `sweep` on or off, and the role its segments take. */
const CONTROLS: [string, (sweep: boolean) => ReactElement, string][] = [
  ['SegmentedBar', (sweep) => <SegmentedBar mode="multiple" aria-label="letters" items={ITEMS} value={[]} sweep={sweep} onChange={noop} />, 'button'],
  ['ToggleChips', (sweep) => <ToggleChips aria-label="letters" items={ITEMS} value={[]} sweep={sweep} onChange={noop} />, 'button'],
  ['CheckboxGroup', (sweep) => <CheckboxGroup aria-label="letters" items={ITEMS} value={[]} sweep={sweep} onChange={noop} />, 'checkbox'],
];

describe('turning sweep on and off', () => {
  it.each(CONTROLS)('%s keeps its focused segment, the same element, as sweep turns on and off', (_name, draw, role) => {
    const { rerender } = render(draw(false));
    const focused = screen.getAllByRole(role)[1]!;
    act(() => focused.focus());
    rerender(draw(true));
    expect(screen.getAllByRole(role)[1]).toBe(focused);
    expect(document.activeElement).toBe(focused);
    rerender(draw(false));
    expect(screen.getAllByRole(role)[1]).toBe(focused);
    expect(document.activeElement).toBe(focused);
  });
});
