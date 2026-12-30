import { expect, it } from 'vitest';
import { NO_SELECTION } from './viewerSelection';

it('keeps a stable empty snapshot outside a surface', () => {
  expect(NO_SELECTION.current).toBe(NO_SELECTION.get());
});
