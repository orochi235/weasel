import { expect, test } from 'vitest';
import { HANDLE, HANDLE_IDS, handlesFor, measureTrack, savedHandles, specFromHandles } from './trackGeometry';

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

test('nearby bearings keep their short sweep', () => {
  const center = { x: 280, y: 236 };
  const h = handlesFor({ center, radius: 150, start: 0, end: 0 }, center);
  h.end = { x: 281, y: 86 };
  const m = measureTrack(specFromHandles(h, 'cw'), h.probe, 7);
  expect(m.sweep).toBeCloseTo(0.382);
});

test('closed tracks space stations evenly around the seam', () => {
  const center = { x: 280, y: 236 };
  const m = measureTrack({ center, radius: 150, start: 0, end: 0 }, center, 7);
  expect(m.stations.map(({ g }) => g)).toEqual(Array.from({ length: 7 }, (_, i) => i / 7));
});
