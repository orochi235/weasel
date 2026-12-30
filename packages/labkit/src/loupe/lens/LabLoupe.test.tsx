import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defineInstrument } from '../../instrument/defineInstrument';
import { Lab } from '../../lab/Lab';
import { LensRegionsContext } from '../regions/lensRegionContext';
import { createLensRegions, type LensRegions } from '../regions/lensRegions';
import type { LensSource, LensSourceRequest } from '../sources/lensSource';
import { createLabLoupeSources, createParkedScene } from './LabLoupe';
import { MAX_LENSES } from './lensActionDefs';
import { lensesOf, settingsOf } from './lensScene';

const realGetContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  // jsdom has no elementsFromPoint to spy on until one is defined.
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = realGetContext;
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function spySource(name: string): LensSource<null> & { slots: HTMLElement[] } {
  const slots: HTMLElement[] = [];
  return {
    slots,
    kind: 'live',
    produces: 'dom',
    label: () => name,
    status: () => true,
    subscribe: () => () => {},
    attach(slot) {
      slots.push(slot);
      return { update: () => {}, detach: () => {} };
    },
  };
}

const request: LensSourceRequest<null> = {
  lensId: 'a',
  reticle: { x: 10, y: 10 },
  factor: 4,
  size: { width: 40, height: 40 },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
};

/** A lab with one canvas trial, and the regions it provides, read from inside it. */
async function canvasLab(): Promise<{ regions: LensRegions<null>; stack: HTMLElement }> {
  let regions: LensRegions<null> | null = null;
  const drawn = defineInstrument<Record<string, never>, Record<string, never>>({
    name: 'Drawn',
    initialState: () => ({}),
    render: () => (
      <LensRegionsContext.Consumer>
        {(r) => {
          regions = r as LensRegions<null>;
          return null;
        }}
      </LensRegionsContext.Consumer>
    ),
    canvas: { layers: [{ id: 'main', draw: () => undefined }] },
  });
  const { container } = await renderSettled(<Lab instruments={[drawn]} />, { wrapper: withIcons });
  const stack = container.querySelector<HTMLElement>('.lk-canvas-stack');
  if (!regions || !stack) throw new Error('no regions or no stack');
  return { regions, stack };
}

describe('a lab loupe’s sources', () => {
  it('give a lens over a <CanvasStack> the source the stack declared', async () => {
    const { regions, stack } = await canvasLab();
    const clone = spySource('clone');
    const { live } = createLabLoupeSources(regions, clone);
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([stack, document.body]);
    const declared = regions.regionOf(stack)?.sources.live;
    if (!declared) throw new Error('the stack declared no Live source');
    const attach = vi
      .spyOn(declared, 'attach')
      .mockReturnValue({ update: () => {}, detach: () => {} });
    const slot = document.createElement('div');
    live.attach(slot, request);
    expect(attach).toHaveBeenCalledWith(slot, { ...request, doc: document });
    expect(clone.slots).toHaveLength(0);
    expect(live.label(request)).toBe(declared.label(request));
  });

  it('give a lens over plain DOM the clone source', () => {
    const regions = createLensRegions<null>();
    const clone = spySource('clone');
    const { live, pixels } = createLabLoupeSources(regions, clone);
    const text = document.createElement('p');
    document.body.append(text);
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([text, document.body]);
    const slot = document.createElement('div');
    live.attach(slot, request);
    expect(clone.slots).toEqual([slot]);
    expect(live.label(request)).toBe('clone');
    expect(pixels.status()).not.toBe(true);
  });
});

describe('a Live lens over a region offering only Pixels', () => {
  /** The routed Live source over `el`, whose region offers `pixels` alone, with a slot attached and what it said. */
  function overPixels() {
    const regions = createLensRegions<null>();
    const clone = spySource('clone');
    const shown = spySource('pixels');
    const pixels = {
      ...shown,
      kind: 'pixels',
      produces: 'pixels',
      capture: async () => ({ reason: 'no test capture' }),
    } as LensSource<null>;
    const { live } = createLabLoupeSources(regions, clone);
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const text = document.body.appendChild(document.createElement('p'));
    regions.register(canvas, { pixels });
    const probe = vi.spyOn(document, 'elementsFromPoint').mockReturnValue([canvas, document.body]);
    const slot = document.createElement('div');
    live.attach(slot, request);
    return { live, clone, shown, slot, text, probe };
  }

  it('shows and names those pixels, not a copy of the canvas', () => {
    const { live, clone, shown, slot } = overPixels();
    expect(shown.slots).toEqual([slot]);
    expect(clone.slots).toHaveLength(0);
    expect(live.label(request)).toBe('pixels');
  });

  it('is handed to the clone, and says so, once a remeasure finds plain DOM under its still reticle', () => {
    const { live, clone, slot, text, probe } = overPixels();
    const labels: string[] = [];
    live.subscribe(() => labels.push(live.label(request)));
    probe.mockReturnValue([text, document.body]);
    live.remeasure();
    expect(clone.slots).toEqual([slot]);
    expect(labels.at(-1)).toBe('clone');
  });
});

describe('createParkedScene', () => {
  it('opens with each parked lens and its settings, in one undo step', () => {
    const scene = createParkedScene([
      { id: 'a', body: { x: 300, y: 100 }, reticle: { x: 50, y: 50 }, settings: { factor: 8 } },
      { id: 'b', body: { x: 500, y: 100 }, reticle: { x: 50, y: 50 } },
    ]);
    expect(lensesOf(scene)).toHaveLength(2);
    expect(settingsOf(scene, 'a')?.factor).toBe(8);
    scene.history.undo();
    expect(lensesOf(scene)).toHaveLength(0);
  });

  it('opens with MAX_LENSES, and refuses one more', () => {
    const parked = Array.from({ length: MAX_LENSES + 1 }, (_, i) => ({
      id: `p${i}`,
      body: { x: 100 * i, y: 100 },
      reticle: { x: 50, y: 50 },
    }));
    expect(lensesOf(createParkedScene(parked.slice(1)))).toHaveLength(MAX_LENSES);
    expect(() => createParkedScene(parked)).toThrow(RangeError);
  });

  it('opens empty with no lenses', () => {
    expect(lensesOf(createParkedScene([]))).toHaveLength(0);
  });
});
