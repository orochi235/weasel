import { expect, it } from 'vitest';
import { overlayRoleStroke } from './overlayRoleStrokes';

it('lets callers customize a dash pattern without changing later strokes', () => {
  const local = overlayRoleStroke('cut', null);
  local?.dash?.splice(0, 2, 2, 2);
  expect(overlayRoleStroke('cut', null)?.dash).toEqual([6, 4]);
});
