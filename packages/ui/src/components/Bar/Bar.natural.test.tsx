import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Bar } from './Bar';
import { stubLayout } from './layoutStub.fixtures';

// jsdom lays nothing out: each item is 30 px long, the lead 20 px, and the bar 0 px, so its line holds nothing.
beforeEach(() => {
  stubLayout((el) => ({
    // A spacer has grown into 500 px of slack.
    width: el.matches('[data-bar-lead]') ? 20 : el.matches('[data-bar-item][aria-hidden]') ? 500 : el.matches('[data-bar-item]') ? 30 : 0,
    height: 20,
  }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const cells = ['a', 'b', 'c'].map((key) => <button key={key} type="button">{key}</button>);

it('asks for the length that holds its lead and every item, though its line holds fewer', () => {
  render(<Bar label="Tools" lead="label" overflow="menu">{cells}</Bar>);
  const bar = screen.getByRole('toolbar', { name: 'Tools' });
  expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
  expect(bar.style.getPropertyValue('--bar-natural')).toBe('110px');
});

it('asks for nothing when it scrolls instead', () => {
  render(<Bar label="Tools" lead="label">{cells}</Bar>);
  expect(screen.getByRole('toolbar', { name: 'Tools' }).style.getPropertyValue('--bar-natural')).toBe('');
});

it('asks again when its lead appears or leaves', () => {
  const { rerender } = render(<Bar label="Tools" overflow="menu">{cells}</Bar>);
  const bar = screen.getByRole('toolbar', { name: 'Tools' });
  expect(bar.style.getPropertyValue('--bar-natural')).toBe('90px');
  rerender(<Bar label="Tools" lead="label" overflow="menu">{cells}</Bar>);
  expect(bar.style.getPropertyValue('--bar-natural')).toBe('110px');
  rerender(<Bar label="Tools" overflow="menu">{cells}</Bar>);
  expect(bar.style.getPropertyValue('--bar-natural')).toBe('90px');
});

it('counts a spacer as no length, whatever slack it has grown into', () => {
  render(<Bar label="Tools" overflow="menu">{cells[0]}<Bar.Spacer />{cells[1]}{cells[2]}</Bar>);
  expect(screen.getByRole('toolbar', { name: 'Tools' }).style.getPropertyValue('--bar-natural')).toBe('90px');
});
