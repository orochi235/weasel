import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Select } from './Select';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("a Select's options sections", () => {
  it('take keys no option value can share', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <Select
        aria-label="Pick"
        defaultSelectedKey="section-1"
        options={[{ value: 'section-1', label: 'A' }, { title: 'T', options: [{ value: 'b', label: 'B' }] }]}
      />,
    );
    const trigger = screen.getByRole('button', { name: /Pick/ });
    act(() => trigger.focus());
    act(() => { fireEvent.keyDown(trigger, { key: 'ArrowDown' }); });
    act(() => { fireEvent.keyUp(trigger, { key: 'ArrowDown' }); });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['A', 'B']);
    expect(error.mock.calls.flat().join(' ')).not.toMatch(/same key/);
  });
});
