import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import type { GradientPaint } from '@weasel-js/paint';
import { renderWithIcons } from '../../testing/withIcons';
import { PaintInput } from './PaintInput';

const LINEAR: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 1, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000ff' },
    { offset: 1, color: '#0000ffff' },
  ],
  units: 'bounds',
};

describe('PaintInput — switching kinds', () => {
  afterEach(cleanup);

  it('settles on a subject that is not equal to itself', () => {
    renderWithIcons(<PaintInput subject={Number.NaN} value={LINEAR} onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Linear' })).toBeChecked();
  });
});
