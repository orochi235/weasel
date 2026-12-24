import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { REST_MS } from '../Tree/useRowTip';
import { ReadOnly } from '../Disabled';
import { MenuButton } from './MenuButton';
import s from './MenuButton.module.css';

const css = readFileSync(resolve(__dirname, 'MenuButton.module.css'), 'utf8');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ITEMS = [
  { value: 'sine', label: 'Sine wave' },
  { value: 'locked', label: 'Locked', disabled: true, disabledReason: 'Needs a second trial' },
  { value: 'garden', label: 'Garden' },
];

describe('a MenuButton with a disabled item', () => {
  it('lands its arrow keys on the item, says why once the highlight rests, and runs nothing on Enter', () => {
    vi.useFakeTimers();
    const onAction = vi.fn();
    render(<MenuButton label="Add trial…" items={ITEMS} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: /Add trial…/ }));
    const menu = screen.getByRole('menu');
    act(() => { fireEvent.keyDown(menu, { key: 'ArrowDown' }); });
    const locked = screen.getByRole('menuitem', { name: /Locked/ });
    expect(menu.getAttribute('aria-activedescendant')).toBe(locked.id);
    act(() => { vi.advanceTimersByTime(REST_MS); });
    expect(screen.getByRole('tooltip').textContent).toContain('Needs a second trial');
    act(() => { fireEvent.keyDown(menu, { key: 'Enter' }); });
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeTruthy();
  });
});

describe('a MenuButton in a read-only scope', () => {
  it('opens no menu when it shows a current value', () => {
    render(<ReadOnly when reason="Locked"><MenuButton current label="Sine wave" items={ITEMS} /></ReadOnly>);
    fireEvent.click(screen.getByRole('button', { name: /Sine wave/ }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('still opens as an action menu', () => {
    render(<ReadOnly when reason="Locked"><MenuButton label="Add trial…" items={ITEMS} /></ReadOnly>);
    fireEvent.click(screen.getByRole('button', { name: /Add trial…/ }));
    expect(screen.getByRole('menu')).toBeTruthy();
  });
});

describe('an open MenuButton that becomes disabled', () => {
  it('closes its menu, so no row runs', () => {
    const onAction = vi.fn();
    const view = render(<MenuButton label="Edit" items={ITEMS} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: /Edit/ }), { detail: 1 });
    const row = screen.getByRole('menuitem', { name: 'Garden' });
    view.rerender(<MenuButton label="Edit" items={ITEMS} onAction={onAction} disabled disabledReason="Locked" />);
    fireEvent.click(row);
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('a bare MenuButton disabled for a reason', () => {
  it('is marked data-disabled, and dimmed and kept from its hover color by that mark', () => {
    render(<MenuButton bare label="Dashboard" disabled disabledReason="No pages yet" items={ITEMS} />);
    const trigger = screen.getByRole('button', { name: /Dashboard/ });
    expect(trigger).toHaveClass(s.bare!);
    expect(trigger).not.toBeDisabled();
    expect(trigger).toHaveAttribute('data-disabled');
    expect(css).toContain('.bare:is(:disabled, [data-disabled]) {');
    expect(css).toContain('.bare:hover:not(:disabled, [data-disabled]) {');
  });
});

describe("a framed MenuButton's padding", () => {
  it('keeps the wider inset on the label side in either direction', () => {
    expect(css).toContain('padding-inline: var(--wzl-space-5) var(--wzl-space-3);');
    expect(css).not.toMatch(/padding: 0 var\(--wzl-space-3\) 0 var\(--wzl-space-5\)/);
  });
});

describe('a bare current MenuButton', () => {
  it('lets its label follow the trigger, hover color included, rather than the current label color', () => {
    render(<MenuButton bare current label="Sine wave" items={ITEMS} />);
    expect(screen.getByRole('button', { name: /Sine wave/ })).toHaveClass(s.bare!);
    expect(css).toContain('.trigger[data-current]:not(.bare) .label {');
    expect(css).not.toContain('.trigger[data-current] .label {');
  });
});

it('returns focus when an open trigger becomes current', () => {
  const view = render(<ReadOnly when><MenuButton label="Edit" items={ITEMS} /></ReadOnly>);
  const button = screen.getByRole('button');
  fireEvent.click(button);
  expect(screen.getByRole('menu')).toHaveFocus();
  view.rerender(<ReadOnly when><MenuButton label="Edit" items={ITEMS} current /></ReadOnly>);
  expect(screen.queryByRole('menu')).toBeNull();
  expect(button).toHaveFocus();
});
