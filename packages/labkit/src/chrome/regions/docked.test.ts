import { describe, expect, it } from 'vitest';
import { canUndock, isDocked } from './docked';

const section = (undockable?: boolean) => ({
  id: 's',
  item: { title: 'S', body: null, ...(undockable === undefined ? {} : { undockable }) },
});

describe('docking a sidebar contribution', () => {
  it.each([
    ['a section', section(), true],
    ['an undockable section', section(true), true],
    ['a dock-only section', section(false), false],
    ['a contribution that draws itself', { id: 's', render: () => null }, false],
  ])('%s: undocks only where it may, and stays docked otherwise', (_, c, can) => {
    expect(canUndock(c)).toBe(can);
    expect(isDocked(c, ['s'])).toBe(!can);
    expect(isDocked(c, [])).toBe(true);
  });
});
