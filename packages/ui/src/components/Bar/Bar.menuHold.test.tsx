import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Bar } from './Bar';
import { stubLayout } from './layoutStub.fixtures';

// jsdom lays nothing out: each item is 30 px long and the bar 0 px, so every item folds into More.
beforeEach(() => stubLayout((el) => ({ width: el.matches('[data-bar-item]') ? 30 : 0, height: 20 })));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const cells = (keys: string[]) => keys.map((key) => <button key={key} type="button">{key}</button>);

it('keeps its open More menu open when a child it has never measured joins it', () => {
  const { rerender } = render(<Bar label="Tools" overflow="menu">{cells(['a', 'b'])}</Bar>);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(within(screen.getByRole('dialog', { name: 'More' })).getByRole('button', { name: 'b' })).toBeInTheDocument();
  rerender(<Bar label="Tools" overflow="menu">{cells(['a', 'b', 'c'])}</Bar>);
  expect(within(screen.getByRole('dialog', { name: 'More' })).getByRole('button', { name: 'c' })).toBeInTheDocument();
});

it('folds nothing while it wraps', () => {
  render(<Bar label="Tools" overflow="menu" wrap>{cells(['a', 'b'])}</Bar>);
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  expect(screen.getByRole('toolbar')).not.toHaveAttribute('data-overflow');
  expect(screen.getByRole('button', { name: 'b' })).toBeInTheDocument();
});
