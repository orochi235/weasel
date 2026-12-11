import { expect, test } from 'vitest';
import { HANDLE, HANDLE_IDS, handlesFor, savedHandles } from './trackGeometry';

const all = Object.fromEntries(HANDLE_IDS.map((id) => [id, { x: 10, y: 20 }]));

test('saved handles read back only when every handle has a finite x and y', () => {
  expect(savedHandles(all)).toEqual(all);
  expect(savedHandles({ ...all, probe: { x: 10 } })).toBeNull();
  expect(savedHandles({ ...all, probe: { x: 10, y: null } })).toBeNull();
  expect(savedHandles({ ...all, probe: undefined })).toBeNull();
  expect(savedHandles('x')).toBeNull();
  expect(savedHandles(undefined)).toBeNull();
});

test("a whole circle's start and end handles sit apart, on the same bearing", () => {
  const h = handlesFor({ center: { x: 100, y: 100 }, radius: 50, start: 0, end: 0, direction: 'cw' }, { x: 0, y: 0 });
  expect(Math.hypot(h.end.x - h.start.x, h.end.y - h.start.y)).toBeGreaterThanOrEqual(HANDLE);
  expect(h.end.x).toBeCloseTo(h.start.x);
});
