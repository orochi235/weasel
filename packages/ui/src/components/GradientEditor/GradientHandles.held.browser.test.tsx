import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

test.each([['readOnly', 'default'], ['disabled', 'not-allowed']] as const)('a %s handle shows the %s cursor', (hold, shown) => {
  render(<GradientHandles value={LINEAR} toScreen={same} toLocal={same} onChange={() => {}} width={100} height={20} {...{ [hold]: true }} />);
  expect(cursor()).toBe(shown);
});

test('a drag inside a scaled panel moves by the corresponding SVG distance', () => {
  let changed: GradientPaint | undefined;
  render(
    <div style={{ position: 'relative', width: 100, height: 20, transform: 'scale(2)' }}>
      <GradientHandles value={LINEAR} toScreen={same} toLocal={same} onChange={(next) => { changed = next; }} width={100} height={20} />
    </div>,
  );
  const handle = screen.getByLabelText('Gradient start');
  const box = handle.getBoundingClientRect();
  const position = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, pointerId: 1 };
  fireEvent.pointerDown(handle, position);
  fireEvent.pointerMove(handle, { ...position, clientX: position.clientX + 20 });
  fireEvent.pointerUp(handle, { ...position, clientX: position.clientX + 20 });
  expect(changed).toMatchObject({ from: { x: 20, y: 10 } });
});

test('handles disabled without a reason are transparent to pointer hit testing', () => {
  render(<GradientHandles value={LINEAR} toScreen={same} toLocal={same} onChange={() => {}} width={100} height={20} disabled />);
  expect(getComputedStyle(screen.getByLabelText('Gradient start')).pointerEvents).toBe('none');
});
