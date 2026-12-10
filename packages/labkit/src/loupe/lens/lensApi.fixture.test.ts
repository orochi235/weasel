import { expect, it } from 'vitest';
import { requireValue } from '../../testing/require';
import { closeLens } from './lensActionDefs';
import { lensApiFixture } from './lensApi.fixture';

it('falls back to the latest lens once the focused one closes, as the host api does', () => {
  const api = lensApiFixture();
  const first = requireValue(api.add());
  const second = requireValue(api.add());
  api.focus(first);
  closeLens(api, first);
  expect(api.current()).toBe(second);
});
