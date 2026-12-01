import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { GradientPaint } from '@weasel-js/paint';
import { GradientHandles } from './GradientHandles';

afterEach(cleanup);

const LINEAR: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 10, y: 10 },
  to: { x: 90, y: 10 },
  stops: [{ offset: 0, color: '#000000ff' }, { offset: 1, color: '#ffffffff' }],
  units: 'local',
};
const same = (p: { x: number; y: number }) => p;
const cursor = () => getComputedStyle(screen.getByLabelText('Gradient start')).cursor;

test('a live handle shows the grab cursor', () => {
  render(<GradientHandles value={LINEAR} toScreen={same} toLocal={same} onChange={() => {}} width={100} height={20} />);
  expect(cursor()).toBe('grab');
});

test.each([['readOnly'], ['disabled']] as const)('a %s handle drops the grab cursor', (hold) => {
  render(<GradientHandles value={LINEAR} toScreen={same} toLocal={same} onChange={() => {}} width={100} height={20} {...{ [hold]: true }} />);
  expect(cursor()).toBe('default');
});
