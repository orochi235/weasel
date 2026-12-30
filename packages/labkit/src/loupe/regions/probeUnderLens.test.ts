import { afterEach, describe, expect, it } from 'vitest';
import { LENS_COPY_ATTR, probeUnderLens } from './probeUnderLens';

function lens() {
  const layer = document.createElement('div');
  layer.className = 'lk-lens-layer';
  const slot = document.createElement('div');
  const copy = document.createElement('div');
  copy.setAttribute(LENS_COPY_ATTR, '');
  copy.inert = true;
  slot.append(copy);
  layer.append(slot);
  document.body.append(layer);
  return { layer, slot, copy };
}

afterEach(() => document.body.replaceChildren());

describe('probeUnderLens', () => {
  it("hands the layer back marked for the outer probe's kind after an inner probe", () => {
    const { layer, slot, copy } = lens();
    const seen = probeUnderLens(slot, 'interior', () => {
      probeUnderLens(slot, 'beneath', () => layer.dataset.probe);
      return { probe: layer.dataset.probe, inert: copy.inert };
    });
    expect(seen).toEqual({ probe: 'interior', inert: false });
    expect(layer.hasAttribute('data-probe')).toBe(false);
    expect(copy.inert).toBe(true);
  });

  it('marks the enclosing layer for a probe inside nested shadow roots', () => {
    const { layer, copy } = lens();
    const root = copy.attachShadow({ mode: 'open' });
    const host = root.appendChild(document.createElement('div'));
    const inner = host.attachShadow({ mode: 'open' });
    const hit = inner.appendChild(document.createElement('span'));
    expect(probeUnderLens(hit, 'interior', () => [layer.dataset.probe, copy.inert])).toEqual([
      'interior',
      false,
    ]);
    expect(layer.dataset.probe).toBeUndefined();
    expect(copy.inert).toBe(true);
  });

  it('unmarks the layer and re-inerts the copies when the hit test throws', () => {
    const { layer, slot, copy } = lens();
    expect(() =>
      probeUnderLens(slot, 'interior', () => {
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(layer.hasAttribute('data-probe')).toBe(false);
    expect(copy.inert).toBe(true);
  });
});
