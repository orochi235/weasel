import { expect, it } from 'vitest';
import { paneBounds } from './split';

const RANGE = { value: 400, min: 200, max: 600 };

it('gives the seam its full range where the row has room, and before the row is measured', () => {
  expect(paneBounds(1200, RANGE)).toEqual({ min: 200, max: 600 });
  expect(paneBounds(0, RANGE)).toEqual({ min: 200, max: 600 });
});

it('stops the seam where the other pane has its least width left', () => {
  expect(paneBounds(704, RANGE)).toEqual({ min: 200, max: 500 });
  expect(paneBounds(404, RANGE)).toEqual({ min: 200, max: 200 });
});

it('splits a row too narrow for both panes in half', () => {
  expect(paneBounds(351, RANGE)).toEqual({ min: 173, max: 173 });
});
