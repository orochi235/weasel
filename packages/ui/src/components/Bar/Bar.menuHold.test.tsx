import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Bar } from './Bar';

// jsdom lays nothing out: each item is 30 px long and the bar 0 px, so every item folds into More.
const realRect = Element.prototype.getBoundingClientRect;
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function box(this: Element) {
    const width = this.matches('[data-bar-item]') ? 30 : 0;
    return { x: 0, y: 0, left: 0, top: 0, right: width, bottom: 20, width, height: 20, toJSON: () => {} } as DOMRect;
  };
});
afterAll(() => {
  Element.prototype.getBoundingClientRect = realRect;
});
afterEach(cleanup);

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
