import { fireEvent, render, screen, within } from '@testing-library/react';
import { pref } from '@weasel-js/prefs';
import { expect, it, vi } from 'vitest';
import { PrefControl } from './PrefControl';

const LEAF = pref.ramp('Heat', 'ice', { ice: ['#12233a', '#a9e2f3'], gray: { colors: ['#000', '#fff'], space: 'srgb' } });

const strips = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[style*="--ramp"]')].map((s) => s.style.getPropertyValue('--ramp'));

it('draws the chosen ramp in the trigger and every ramp in the list', () => {
  const onChange = vi.fn();
  render(<PrefControl pref={LEAF} value="ice" onChange={onChange} />);
  const trigger = screen.getByRole('button');
  expect(strips(trigger)).toEqual(['linear-gradient(in oklch to right, #12233a, #a9e2f3)']);
  fireEvent.click(trigger);
  const rows = within(screen.getByRole('listbox')).getAllByRole('option');
  expect(rows.map((r) => [r.textContent, strips(r)])).toEqual([
    ['Ice', ['linear-gradient(in oklch to right, #12233a, #a9e2f3)']],
    ['Gray', ['linear-gradient(in srgb to right, #000, #fff)']],
  ]);
});
