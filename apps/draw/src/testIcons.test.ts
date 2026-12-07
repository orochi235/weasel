import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { DRAW_ICONS, renderWithIcons } from './testIcons';

const kitRender = vi.hoisted(() => vi.fn());
vi.mock('@weasel-js/ui/testing/withIcons', async (load) => ({ ...(await load<object>()), renderWithIcons: kitRender }));

describe('renderWithIcons', () => {
  it("registers a caller's tables beside WeaselDraw's, not in place of them", () => {
    const extra = DRAW_ICONS[0];
    renderWithIcons(createElement('div'), { icons: [extra] });
    expect(kitRender.mock.calls[0][1].icons).toEqual([...DRAW_ICONS, extra]);
  });

  it("keeps WeaselDraw's tables when the caller passes icons as undefined", () => {
    renderWithIcons(createElement('div'), { icons: undefined });
    expect(kitRender.mock.calls.at(-1)![1].icons).toEqual(DRAW_ICONS);
  });
});
