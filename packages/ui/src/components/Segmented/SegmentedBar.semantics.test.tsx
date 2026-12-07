import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { arcShape } from '@weasel-js/geom';
import { Along } from '../Along';
import { RunScope } from '../Run';
import { SegmentedBar } from './SegmentedBar';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SegmentedBar segment identity', () => {
  it('keeps the values 1 and "1" apart', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <Along shape={arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 })}>
        <SegmentedBar<string | number> mode="multiple" aria-label="Ones" items={[{ value: 1, label: 'one' }, { value: '1', label: 'One' }]} value={[]} onChange={() => {}} />
      </Along>,
    );
    expect(error.mock.calls.flat().join(' ')).not.toMatch(/same key/);
    const keys = screen.getAllByRole('button').map((b) => b.getAttribute('data-segment'));
    expect(new Set(keys).size).toBe(2);
  });
});

describe('SegmentedBar orientation', () => {
  it('tells assistive technology a vertical toolbar or radio group runs vertically', () => {
    render(
      <>
        <SegmentedBar mode="momentary" orientation="vertical" aria-label="Do" items={[{ value: 'x', label: 'X' }]} />
        <RunScope orientation="vertical">
          <SegmentedBar aria-label="Pick" items={[{ value: 'a', label: 'A' }]} value="a" onChange={() => {}} />
        </RunScope>
        <SegmentedBar mode="momentary" aria-label="Flat" items={[{ value: 'x', label: 'X' }]} />
      </>,
    );
    expect(screen.getByRole('toolbar', { name: 'Do' })).toHaveAttribute('aria-orientation', 'vertical');
    expect(screen.getByRole('radiogroup', { name: 'Pick' })).toHaveAttribute('aria-orientation', 'vertical');
    expect(screen.getByRole('toolbar', { name: 'Flat' })).not.toHaveAttribute('aria-orientation');
  });
});
