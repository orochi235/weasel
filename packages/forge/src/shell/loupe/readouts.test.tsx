import { act, render, screen } from '@testing-library/react';
import { createEmitter } from '@weasel-js/registry';
import type { LensCapture, LensIds, LensSettings, LensSource, LensSources } from '@weasel-js/labkit/loupe';
import { LENS_DEFAULTS, LENS_REST_MS } from '@weasel-js/labkit/loupe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { targetOf } from '../../styles/styleRules';
import type { ForgeComparison } from './conditions';
import { colorAt } from './paintedColor';
import { endpoint, payload, request, resizableHost, resizes, settle, stubBitmaps } from './pixels.fixture';
import { createPixelsSource } from './pixelsSource';
import { ContrastReadout, contrastAt, TokenReadout, UNDETERMINED } from './readouts';
import type { TrialHit } from './trialAt';

// jsdom has no canvas, so a capture's pixels come from this stand-in for `readBitmap`.
const pixels = vi.hoisted(() => ({ image: null as ImageData | null }));
vi.mock('@weasel-js/labkit/loupe', async (original) => ({
  ...(await original<typeof import('@weasel-js/labkit/loupe')>()),
  readBitmap: () => pixels.image,
}));
// Counts the declaring rules the Token readout reads off the sheets.
vi.mock('../../styles/styleRules', async (original) => {
  const actual = await original<typeof import('../../styles/styleRules')>();
  return { ...actual, targetOf: vi.fn(actual.targetOf) };
});

function el(html: string): Element {
  document.body.innerHTML = html;
  return document.body.querySelector('[data-aim]') as Element;
}

const originalElementsFromPoint = document.elementsFromPoint;
const originalClientRects = Range.prototype.getClientRects;

// jsdom lays nothing out, so every text run is taken to be drawn under the aim: a proxy for the hit test the
// browser test makes for real.
beforeEach(() => {
  Range.prototype.getClientRects = () => [new DOMRect(-1e6, -1e6, 2e6, 2e6)] as unknown as DOMRectList;
});

afterEach(() => {
  document.elementsFromPoint = originalElementsFromPoint;
  Range.prototype.getClientRects = originalClientRects;
  document.body.replaceChildren();
  pixels.image = null;
});

/** `el` and every element it is drawn in, as a real hit test answers them under a point over `el`: nearest first. */
function hits(el: Element): Element[] {
  const out: Element[] = [];
  for (let at: Element | null = el; at; at = at.parentElement) out.push(at);
  return out;
}

/** A Live aim at `elements`, topmost first, then the ancestors of the last, read inside the document's body. */
const at = (...elements: Element[]) => {
  const stack = [...elements.slice(0, -1), ...hits(elements.at(-1) as Element)];
  document.elementsFromPoint = () => stack;
  return { within: document.body, point: { x: 0, y: 0 } };
};

describe('contrastAt over a Live source', () => {
  it('reads the text color against the first opaque background up the tree', () => {
    const aim = el(
      '<div style="background-color: rgb(255, 255, 255)"><div style="background-color: transparent"><p data-aim style="color: rgb(0, 0, 0)">Hi</p></div></div>',
    );
    const got = contrastAt('live', at(aim));
    expect(got).toMatchObject({ aa: true, aaa: true, large: false });
    expect('ratio' in got && got.ratio).toBeCloseTo(21, 5);
  });

  it('reads the text against every translucent background laid over the opaque one beneath', () => {
    const aim = el(
      '<div style="background-color: rgb(255, 255, 255)"><div style="background-color: rgba(0, 0, 0, 0.9)"><p data-aim style="color: rgb(0, 0, 0)">Hi</p></div></div>',
    );
    const got = contrastAt('live', at(aim));
    // Black at 90% over white paints rgb(26, 26, 26), against which black text is barely 1.2:1.
    expect('ratio' in got && got.ratio).toBeCloseTo(1.2, 1);
    expect(got).toMatchObject({ aa: false, aaa: false });
  });

  it('reports Contrast unavailable over an element with no text', () => {
    const aim = el('<div style="background-color: white"><div data-aim></div></div>');
    expect(contrastAt('live', at(aim))).toEqual({ unavailable: 'No text under the aim' });
  });

  it('reports it unavailable when nothing under the aim is an element at all', () => {
    expect(contrastAt('live', { point: { x: 0, y: 0 } })).toEqual({ unavailable: 'No text under the aim' });
  });

  it('says so when no ancestor has an opaque background to read against', () => {
    const aim = el('<p data-aim style="color: black">Hi</p>');
    expect(contrastAt('live', at(aim))).toEqual({ unavailable: 'No opaque background behind the text' });
  });

  it('reads no background from outside what the lens reads, as the Token readout does not', () => {
    const aim = el('<div style="background-color: white"><div data-host><p data-aim style="color: black">Hi</p></div></div>');
    const host = document.querySelector<HTMLElement>('[data-host]')!;
    expect(contrastAt('live', { ...at(aim), within: host })).toEqual({ unavailable: 'No opaque background behind the text' });
  });

  it('finds no text where the element’s text runs are drawn away from the aim', () => {
    const aim = el('<div style="background-color: white"><p data-aim style="color: black">Hi</p></div>');
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    expect(contrastAt('live', at(aim))).toEqual({ unavailable: 'No text under the aim' });
  });

  it('says it cannot read a color paint does not parse, rather than that there is no text', () => {
    const aim = el('<div style="background-color: white"><p data-aim style="color: lab(50 20 30)">Hi</p></div>');
    const got = contrastAt('live', at(aim));
    expect(got).toEqual({ unavailable: expect.stringMatching(/^Cannot read the color/) });
  });

  it('says it cannot read an unparseable background instead of calling it opaque', () => {
    const aim = el('<div style="background-color: lab(100 0 0)"><p data-aim style="color: black">Hi</p></div>');
    expect(contrastAt('live', at(aim))).not.toHaveProperty('ratio');
  });

  it.each([
    ['the text’s own opacity', '<div style="background-color: white"><p data-aim style="color: black; opacity: 0.4">Hi</p></div>', 2.85],
    [
      'a group’s opacity, over the opaque background inside it as over the text',
      '<div style="background-color: white"><div style="opacity: 0.5; background-color: black"><p data-aim style="color: white">Hi</p></div></div>',
      // White on black, both at 50% over white: white on rgb(127.5, 127.5, 127.5).
      3.98,
    ],
    [
      'a visible child’s text on what is behind its hidden parent',
      '<div style="background-color: white"><div style="visibility: hidden; background-color: black"><p data-aim style="visibility: visible; color: black">Hi</p></div></div>',
      21,
    ],
    [
      'text on an opaque background over an image',
      '<div style="background-image: linear-gradient(red, blue)"><p data-aim style="color: black; background-color: white">Hi</p></div>',
      21,
    ],
  ])('measures the colors as drawn: %s', (_name, html, ratio) => {
    const got = contrastAt('live', at(el(html)));
    expect('ratio' in got && got.ratio).toBeCloseTo(ratio, 1);
  });

  it.each([
    ['a gradient over a background color', 'background-color: black; background-image: linear-gradient(white, white)'],
    ['a background clipped short of the box', 'background-color: white; background-clip: text'],
    ['a filter', 'background-color: white; filter: invert(1)'],
    ['a blend mode', 'background-color: white; mix-blend-mode: difference'],
  ])('gives no verdict where %s decides the color', (_name, style) => {
    const aim = el(`<div style="background-color: white"><div style="${style}"><p data-aim style="color: white">Hi</p></div></div>`);
    expect(contrastAt('live', at(aim))).toEqual({ unavailable: UNDETERMINED });
  });

  it('reads past an element faded out entirely, which a hit test still finds', () => {
    const aim = el('<div style="background-color: white"><p data-aim style="color: black">Hi</p><div style="opacity: 0"><i>Off</i></div></div>');
    const faded = document.querySelector('i') as Element;
    const { within, point } = at(faded, faded.parentElement as Element, aim);
    expect(contrastAt('live', { within, point })).toMatchObject({ aaa: true });
    expect(colorAt(point, within)?.element).toBe(aim);
  });

  it('names no background color of a hidden box', () => {
    const aim = el(
      '<div data-shown style="background-color: white"><div style="visibility: hidden; background-color: black"><div data-aim style="visibility: visible"></div></div></div>',
    );
    const { within, point } = at(aim);
    expect(colorAt(point, within)?.element).toBe(document.querySelector('[data-shown]'));
  });

  it('counts 24px text, and 18.66px bold text, as large', () => {
    const big = el('<div style="background-color: white"><p data-aim style="color: black; font-size: 24px">Hi</p></div>');
    expect(contrastAt('live', at(big))).toMatchObject({ large: true });
    const bold = el('<div style="background-color: white"><p data-aim style="color: black; font-size: 19px; font-weight: 700">Hi</p></div>');
    expect(contrastAt('live', at(bold))).toMatchObject({ large: true });
    const thin = el('<div style="background-color: white"><p data-aim style="color: black; font-size: 19px; font-weight: 400">Hi</p></div>');
    expect(contrastAt('live', at(thin))).toMatchObject({ large: false });
  });

  it('applies the large-text thresholds to the verdict', () => {
    const aim = el('<div style="background-color: white"><p data-aim style="color: rgb(130, 130, 130); font-size: 24px">Hi</p></div>');
    const got = contrastAt('live', at(aim));
    expect(got).toMatchObject({ large: true, aa: true, aaa: false });
  });
});

describe('the paints at the aim, which Token and Contrast both read', () => {
  const q = (selector: string) => document.querySelector(selector) as Element;

  it('reads a label under a boxless wrapper whose opacity is 0, which fades nothing', () => {
    const aim = el('<div style="background-color: white"><div style="display: contents; opacity: 0"><p data-aim style="color: black">Hi</p></div></div>');
    const { within, point } = at(aim);
    expect(colorAt(point, within)).toMatchObject({ element: aim, property: 'color' });
    expect(contrastAt('live', { within, point })).toMatchObject({ aaa: true });
  });

  it('calls a gradient over a fallback color undetermined, rather than naming the fallback', () => {
    const aim = el('<div data-aim style="background-color: gray; background-image: linear-gradient(blue, green)"></div>');
    const { within, point } = at(aim);
    expect(colorAt(point, within)).toEqual({ element: aim, undetermined: true });
  });

  it('names a translucent overlay, not the backdrop it lies over', () => {
    el('<div style="background-color: white"><div data-overlay style="background-color: rgba(0, 0, 0, 0.5)"></div></div>');
    const { within, point } = at(q('[data-overlay]'));
    expect(colorAt(point, within)).toMatchObject({ element: q('[data-overlay]'), property: 'background-color', value: 'rgba(0, 0, 0, 0.5)' });
  });

  it('names a translucent panel over an opaque sibling, not the host beneath both', () => {
    el('<div style="background-color: white"><div data-blue style="background-color: blue"></div><div data-red style="background-color: rgba(255, 0, 0, 0.5)"></div></div>');
    const { within, point } = at(q('[data-red]'), q('[data-blue]'));
    expect(colorAt(point, within)).toMatchObject({ element: q('[data-red]'), property: 'background-color' });
  });

  it('measures text against the opaque sibling behind it, not against its parent', () => {
    const aim = el('<div style="background-color: white"><div data-back style="background-color: black"></div><p data-aim style="color: white">Hi</p></div>');
    const got = contrastAt('live', at(aim, q('[data-back]')));
    expect('ratio' in got && got.ratio).toBeCloseTo(21, 5);
  });

  it('measures text under a translucent overlay as the overlay darkens both it and its background', () => {
    const aim = el('<div style="background-color: white"><p data-aim style="color: black">Hi</p><div data-veil style="background-color: rgba(255, 255, 255, 0.5)"></div></div>');
    const got = contrastAt('live', at(q('[data-veil]'), aim));
    // Black at 50% white over it reads rgb(127.5, 127.5, 127.5) on white.
    expect('ratio' in got && got.ratio).toBeCloseTo(3.98, 1);
  });

  it('reads past transparent text to the visible text beneath it', () => {
    const aim = el('<div style="background-color: white"><p data-aim style="color: black">Hi</p><p data-clear style="color: transparent">Hi</p></div>');
    const { within, point } = at(q('[data-clear]'), aim);
    expect(colorAt(point, within)).toMatchObject({ element: aim, property: 'color' });
    expect(contrastAt('live', { within, point })).toMatchObject({ aaa: true });
  });

  it('counts a run’s words, not the spaces between them, as painted text', () => {
    const aim = el('<div data-bg style="background-color: white"><p data-aim style="color: black; white-space: pre">A          B</p></div>');
    // Only the whole run is drawn under the aim; neither word is.
    Range.prototype.getClientRects = function (this: Range) {
      const whole = this.startOffset === 0 && this.endOffset === (this.startContainer.textContent ?? '').length;
      return (whole ? [new DOMRect(-1e6, -1e6, 2e6, 2e6)] : []) as unknown as DOMRectList;
    };
    const { within, point } = at(aim);
    expect(colorAt(point, within)).toMatchObject({ element: q('[data-bg]'), property: 'background-color' });
    expect(contrastAt('live', { within, point })).toEqual({ unavailable: 'No text under the aim' });
  });

  it('gives no verdict where a translucent group with a backdrop filter lies over the text’s opaque background', () => {
    const html = (opacity: string) =>
      `<div style="background-color: white"><div style="opacity: ${opacity}; backdrop-filter: invert(1)"><p data-aim style="color: black; background-color: white">Hi</p></div></div>`;
    expect(contrastAt('live', at(el(html('0.5'))))).toEqual({ unavailable: UNDETERMINED });
    // Opaque, the group shows nothing of the backdrop it filters.
    expect(contrastAt('live', at(el(html('1'))))).toMatchObject({ aaa: true });
  });
});

function image(width: number, height: number, rgb: (x: number, y: number) => [number, number, number]): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.set([...rgb(x, y), 255], (y * width + x) * 4);
  }
  return { data, width, height, colorSpace: 'srgb' } as ImageData;
}

const capture = (dpr = 1): LensCapture => ({
  bitmap: {} as ImageBitmap,
  dpr,
  box: { width: 10, height: 10 },
  at: { x: 5, y: 5 },
});

describe('contrastAt over a Pixels source', () => {
  it('takes the pixel at the aim against the most distant color within two pixels of it', () => {
    pixels.image = image(10, 10, (x, y) => (x === 7 && y === 3 ? [255, 255, 255] : [0, 0, 0]));
    // The ratio alone: pixels do not say whether they are text, so there is no verdict on them.
    expect(contrastAt('pixels', { capture: capture(), point: { x: 5, y: 5 } })).toEqual({ ratio: expect.closeTo(21, 5) });
  });

  it('says there is no second color where the 5×5 neighborhood is all one, whatever lies past it', () => {
    pixels.image = image(10, 10, (x) => (x === 8 ? [255, 255, 255] : [0, 0, 0]));
    expect(contrastAt('pixels', { capture: capture(), point: { x: 5, y: 5 } })).toEqual({ unavailable: 'No second color near the aim' });
  });

  it('finds the aim in capture pixels, which are dpr to a host px', () => {
    pixels.image = image(20, 20, (x) => (x === 10 ? [255, 255, 255] : [0, 0, 0]));
    const got = contrastAt('pixels', { capture: capture(2), point: { x: 5, y: 5 } });
    expect('ratio' in got && got.ratio).toBeCloseTo(21, 5);
  });

  it('is unavailable without a capture, or one whose pixels cannot be read', () => {
    expect(contrastAt('pixels', { point: { x: 0, y: 0 } })).toEqual({ unavailable: 'No capture to read' });
    pixels.image = null;
    expect(contrastAt('pixels', { capture: capture(), point: { x: 5, y: 5 } })).toEqual({
      unavailable: 'No capture to read',
    });
  });

  it('is unavailable at an aim outside the capture', () => {
    pixels.image = image(10, 10, () => [0, 0, 0]);
    expect(contrastAt('pixels', { capture: capture(), point: { x: 50, y: 5 } })).toEqual({
      unavailable: 'The aim is outside the capture',
    });
  });
});

function liveSource(): LensSource<ForgeComparison> {
  return {
    kind: 'live',
    produces: 'dom',
    label: () => 'Live',
    status: () => true,
    subscribe: () => () => {},
    attach: () => ({ update() {}, detach() {} }),
  };
}

const IDS = { lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds;
const SIZE = { width: 160, height: 160 };

function mount(
  settings: Partial<LensSettings<ForgeComparison>>,
  sources: LensSources<ForgeComparison>,
  interior: HTMLElement | null = null,
) {
  return render(
    <ContrastReadout
      lens={IDS}
      settings={{ ...LENS_DEFAULTS, ...settings }}
      sources={sources}
      reticle={{ x: 10, y: 10 }}
      size={SIZE}
      slotScale={{ x: 1, y: 1 }}
      describe={String}
      interior={interior}
    />,
  );
}

describe('ContrastReadout', () => {
  it('shows the ratio and both WCAG verdicts for the text under a Live lens’s aim', async () => {
    const host = document.createElement('div');
    host.dataset.fgHost = 't1';
    host.innerHTML = '<div style="background-color: white"><p style="color: black">Hi</p></div>';
    document.body.append(host);
    document.elementsFromPoint = () => hits(host.querySelector('p') as Element);
    mount({}, { live: liveSource() });
    expect(await screen.findByText(/21\.00:1/)).toBeTruthy();
    expect(screen.getByText(/AA pass/)).toBeTruthy();
    expect(screen.getByText(/AAA pass/)).toBeTruthy();
  });

  it('reads a lens with a comparison from its own compared copy, not the main story', async () => {
    const main = document.createElement('div');
    main.dataset.fgHost = 't1';
    main.innerHTML = '<div style="background-color: white"><p style="color: black">Hi</p></div>';
    const interior = document.createElement('div');
    interior.innerHTML =
      '<div data-fg-copy data-fg-host="t1~lens-a"><div style="background-color: black"><p style="color: rgb(119, 119, 119)">Hi</p></div></div>';
    document.body.append(main, interior);
    const copyText = interior.querySelector('p') as Element;
    document.elementsFromPoint = () => [...hits(copyText), ...hits(main.querySelector('p') as Element)];
    mount({ compare: { kind: 'opposite-mode' } }, { live: liveSource() }, interior);
    // #777 on black is 4.69:1; the main story's black on white would read 21.00:1.
    expect(await screen.findByText(/4\.69:1/)).toBeTruthy();
  });

  it('samples a Split lens’s compared copy at the interior’s center, not the compared half’s', async () => {
    const interior = document.createElement('div');
    interior.getBoundingClientRect = () => new DOMRect(100, 200, 160, 160);
    interior.innerHTML =
      '<div data-fg-copy data-fg-host="t1~lens-a~compared"><div style="background-color: black"><p style="color: white">Hi</p></div></div>';
    document.body.append(interior);
    const copyText = interior.querySelector('p') as Element;
    const asked: [number, number][] = [];
    document.elementsFromPoint = (x, y) => {
      asked.push([x, y]);
      return hits(copyText);
    };
    mount({ compare: { kind: 'opposite-mode' }, view: 'split', seam: 0.25 }, { live: liveSource() }, interior);
    expect(await screen.findByText(/21\.00:1/)).toBeTruthy();
    expect(new Set(asked.map(([x, y]) => `${x},${y}`))).toEqual(new Set(['180,280']));
  });

  it("says it cannot read inside an isolated story's frame, rather than reading the frame's host", async () => {
    const host = document.createElement('div');
    host.className = 'fg-frame-host';
    host.dataset.fgHost = 't1';
    host.innerHTML = '<div style="background-color: white"><p style="color: black">Hi</p></div>';
    document.body.append(host);
    document.elementsFromPoint = () => hits(host.querySelector('p') as Element);
    mount({}, { live: liveSource() });
    expect(await screen.findByText("Cannot read inside an isolated story's frame")).toBeTruthy();
  });

  it('says why it has nothing when the aim is over no text', async () => {
    const host = document.createElement('div');
    host.dataset.fgHost = 't1';
    host.innerHTML = '<div style="background-color: white"></div>';
    document.body.append(host);
    document.elementsFromPoint = () => hits(host.firstElementChild as Element);
    mount({}, { live: liveSource() });
    expect(await screen.findByText('No text under the aim')).toBeTruthy();
  });

  it('reads a Pixels lens’s capture instead of the page', async () => {
    pixels.image = image(10, 10, (x) => (x === 5 ? [255, 255, 255] : [0, 0, 0]));
    const source: LensSource<ForgeComparison> = {
      ...liveSource(),
      kind: 'pixels',
      produces: 'pixels',
      capture: () => Promise.resolve(capture()),
    };
    mount({ source: 'pixels' }, { pixels: source });
    await act(async () => {});
    expect(await screen.findByText('21.00:1')).toBeTruthy();
  });

  it('shows the reason a Pixels capture was refused', async () => {
    const source: LensSource<ForgeComparison> = {
      ...liveSource(),
      kind: 'pixels',
      produces: 'pixels',
      capture: () => Promise.resolve({ reason: 'Nothing under the reticle' }),
    };
    mount({ source: 'pixels' }, { pixels: source });
    expect(await screen.findByText('Nothing under the reticle')).toBeTruthy();
  });

  it('says a Pixels capture failed, rather than leaving the last reading up', async () => {
    const source: LensSource<ForgeComparison> = {
      ...liveSource(),
      kind: 'pixels',
      produces: 'pixels',
      capture: () => Promise.reject(new Error('server went away')),
    };
    mount({ source: 'pixels' }, { pixels: source });
    expect(await screen.findByText('Capture failed: server went away')).toBeTruthy();
  });
});

describe('ContrastReadout over Pixels, as the lens changes', () => {
  const capturing = () => {
    const asked: { x: number; dpr: number }[] = [];
    const source: LensSource<ForgeComparison> = {
      ...liveSource(),
      kind: 'pixels',
      produces: 'pixels',
      capture: (r) => {
        asked.push({ x: r.reticle.x, dpr: r.dpr });
        return Promise.resolve(capture(r.dpr));
      },
    };
    return { asked, sources: { pixels: source } };
  };
  const readout = (sources: LensSources<ForgeComparison>, x: number, dprs: readonly number[] = [1]) => (
    <ContrastReadout
      lens={IDS}
      settings={{ ...LENS_DEFAULTS, source: 'pixels', dprs }}
      sources={sources}
      reticle={{ x, y: 10 }}
      size={SIZE}
      slotScale={{ x: 1, y: 1 }}
      describe={String}
      interior={null}
    />
  );

  afterEach(() => {
    vi.useRealTimers();
  });

  it('captures at once the first time, then only once the reticle has rested, as the lens does', async () => {
    vi.useFakeTimers();
    pixels.image = image(10, 10, () => [0, 0, 0]);
    const { asked, sources } = capturing();
    const { rerender } = render(readout(sources, 10));
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(asked.map((a) => a.x)).toEqual([10]);
    for (const x of [11, 12, 13, 14]) {
      rerender(readout(sources, x));
      await act(async () => vi.advanceTimersByTimeAsync(16));
    }
    expect(asked.map((a) => a.x)).toEqual([10]);
    await act(async () => vi.advanceTimersByTimeAsync(LENS_REST_MS));
    expect(asked.map((a) => a.x)).toEqual([10, 14]);
  });

  it('captures again at the lens’s new DPR under a still reticle', async () => {
    vi.useFakeTimers();
    pixels.image = image(30, 30, () => [0, 0, 0]);
    const { asked, sources } = capturing();
    const { rerender } = render(readout(sources, 10, [1]));
    await act(async () => vi.advanceTimersByTimeAsync(0));
    rerender(readout(sources, 10, [3]));
    await act(async () => vi.advanceTimersByTimeAsync(LENS_REST_MS));
    expect(asked.map((a) => a.dpr)).toEqual([1, 3]);
  });
});

describe('ContrastReadout over Pixels, as the host under a still reticle is resized', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ['an attached lens', {}, [100, 300]],
    ['Difference, which attaches none', { compare: { kind: 'opposite-mode' }, view: 'difference' }, [100, 300]],
  ] as const)('reads the new size’s capture under %s, and captures nothing at an unchanged size', async (_name, settings, widths) => {
    vi.useFakeTimers();
    stubBitmaps();
    const { resize } = resizes();
    const { host, size } = resizableHost(100);
    const { fetch, posts } = endpoint();
    const sized = (hit: TrialHit) => ({ ...payload('s'), box: { width: hit.width, height: 100 } });
    const source = createPixelsSource({ base: '/', payloadFor: sized, fetch, revision: () => 0, subscribeRevision: () => () => {} });
    const handle = 'compare' in settings ? null : source.attach(document.createElement('div'), { ...request(10), lensId: 'a' });
    const answer = async () => {
      // Twice: at first the source has yet to hear that it can capture.
      for (let turn = 0; turn < 2; turn += 1) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(LENS_REST_MS);
          for (const post of posts) post.answer();
          await settle();
        });
      }
    };
    const shown = () => document.querySelector('.fg-lens-contrast')?.textContent ?? null;
    pixels.image = image(200, 200, (x) => (x % 2 ? [255, 255, 255] : [0, 0, 0]));
    const { unmount } = mount({ source: 'pixels', ...settings }, { pixels: source });
    await answer();
    expect(shown()).toBe('21.00:1');
    act(() => resize(host));
    await answer();
    expect(posts.map((p) => p.body.box.width)).toEqual([100]);

    size.width = 300;
    act(() => resize(host));
    expect(shown()).toBeNull();
    pixels.image = image(200, 200, (x) => (x % 2 ? [255, 255, 255] : [119, 119, 119]));
    await answer();
    expect(posts.map((p) => p.body.box.width)).toEqual(widths);
    expect(shown()).toBe('4.48:1');
    unmount();
    handle?.detach();
  });
});

describe('ContrastReadout over Pixels, while a new capture is on its way', () => {
  /** A source whose first capture answers and whose later ones never do. */
  const stalling = () => {
    const listeners = createEmitter();
    let asked = 0;
    const source: LensSource<ForgeComparison> = {
      ...liveSource(),
      kind: 'pixels',
      produces: 'pixels',
      subscribe: listeners.subscribe,
      capture: () => (asked++ === 0 ? Promise.resolve(capture()) : new Promise(() => {})),
    };
    return { source, edit: () => act(() => listeners.emit()) };
  };
  const readout = (sources: LensSources<ForgeComparison>, { x = 10, kind = 'pixels' }: { x?: number; kind?: 'live' | 'pixels' } = {}) => (
    <ContrastReadout
      lens={IDS}
      settings={{ ...LENS_DEFAULTS, source: kind }}
      sources={sources}
      reticle={{ x, y: 10 }}
      size={SIZE}
      slotScale={{ x: 1, y: 1 }}
      describe={String}
      interior={null}
    />
  );
  const shown = () => document.querySelector('.fg-lens-contrast')?.textContent ?? null;

  beforeEach(() => {
    vi.useFakeTimers();
    pixels.image = image(10, 10, (x) => (x === 5 ? [255, 255, 255] : [0, 0, 0]));
    document.elementsFromPoint = () => [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const first = async (sources: LensSources<ForgeComparison>) => {
    const view = render(readout(sources));
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(shown()).toBe('21.00:1');
    return view;
  };

  it('shows nothing once the reticle has moved', async () => {
    const { source } = stalling();
    const { rerender } = await first({ pixels: source });
    rerender(readout({ pixels: source }, { x: 11 }));
    expect(shown()).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(LENS_REST_MS * 4));
    expect(shown()).toBeNull();
  });

  it('shows nothing once the story is edited', async () => {
    const { source, edit } = stalling();
    await first({ pixels: source });
    edit();
    expect(shown()).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(LENS_REST_MS * 4));
    expect(shown()).toBeNull();
  });

  it('shows nothing from before the lens went to Live and back, when it heard of no edit', async () => {
    const { source, edit } = stalling();
    const sources = { live: liveSource(), pixels: source };
    const { rerender } = await first(sources);
    rerender(readout(sources, { kind: 'live' }));
    expect(shown()).toBe('No text under the aim');
    edit();
    rerender(readout(sources));
    expect(shown()).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(LENS_REST_MS * 4));
    expect(shown()).toBeNull();
  });
});

describe('TokenReadout', () => {
  it('follows a class change and an event in the main story under a still, uncompared Pixels lens, and captures nothing', async () => {
    vi.useFakeTimers();
    const capture = vi.fn();
    const source = { ...liveSource(), kind: 'pixels', produces: 'pixels', capture } as LensSource<ForgeComparison>;
    const host = document.createElement('div');
    host.dataset.fgHost = 't1';
    host.innerHTML = '<p style="color: rgb(1, 2, 3)">Hi</p>';
    const other = document.createElement('div');
    other.dataset.fgHost = 't2';
    other.innerHTML = '<p style="color: rgb(7, 8, 9)">Hi</p>';
    const sheet = document.createElement('style');
    sheet.textContent = '.on { color: rgb(4, 5, 6) !important; }';
    document.body.append(sheet, host, other);
    let under = host.querySelector('p')!;
    let hitTests = 0;
    document.elementsFromPoint = () => {
      hitTests += 1;
      return hits(under);
    };
    const frames = () => act(async () => vi.advanceTimersByTimeAsync(100));
    const shown = () => document.querySelector('.fg-lens-token')?.textContent;
    const readout = (x: number) => (
      <TokenReadout
        lens={IDS}
        settings={{ ...(LENS_DEFAULTS as LensSettings<ForgeComparison>), source: 'pixels' }}
        sources={{ pixels: source }}
        reticle={{ x, y: 10 }}
        size={SIZE}
        slotScale={{ x: 1, y: 1 }}
        describe={String}
        interior={null}
      />
    );
    try {
      const { rerender, unmount } = render(readout(10));
      await frames();
      expect(shown()).toBe('color ← rgb(1, 2, 3)');
      under.className = 'on';
      await frames();
      expect(shown()).toBe('color ← rgb(4, 5, 6)');
      // Nothing in the DOM says so, as with a hover: only the event does.
      (sheet.sheet!.cssRules[0] as CSSStyleRule).selectorText = '.off';
      under.dispatchEvent(new Event('pointerover', { bubbles: true }));
      await frames();
      expect(shown()).toBe('color ← rgb(1, 2, 3)');

      // A reading marks what it hit-tests, which is no change of the story's.
      const read = hitTests;
      await frames();
      expect(hitTests).toBe(read);

      under = other.querySelector('p')!;
      rerender(readout(11));
      under.style.color = 'rgb(9, 9, 9)';
      await frames();
      expect(shown()).toBe('color ← rgb(9, 9, 9)');
      expect(capture).not.toHaveBeenCalled();

      unmount();
      const after = hitTests;
      under.style.color = 'rgb(8, 8, 8)';
      await vi.advanceTimersByTimeAsync(100);
      expect(hitTests).toBe(after);
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks the sheets what they declare once, not again on a re-render that changes nothing, and again once one changes', async () => {
    const sheet = document.createElement('style');
    sheet.textContent = '.other { color: red; }';
    document.head.append(sheet);
    const host = document.createElement('div');
    host.dataset.fgHost = 't1';
    // jsdom resolves no var(), so the color is a literal one, declared where the chain still reads every sheet.
    host.innerHTML = '<p style="color: rgb(1, 2, 3)">Hi</p>';
    document.body.append(host);
    document.elementsFromPoint = () => hits(host.querySelector('p') as Element);
    const props = {
      lens: IDS,
      settings: LENS_DEFAULTS as LensSettings<ForgeComparison>,
      sources: { live: liveSource() },
      reticle: { x: 10, y: 10 },
      size: SIZE,
      slotScale: { x: 1, y: 1 },
      describe: String,
      interior: null,
    };
    const reads = vi.mocked(targetOf);
    try {
      const { rerender } = render(<TokenReadout {...props} />);
      expect(await screen.findByText('color ← rgb(1, 2, 3)')).toBeTruthy();
      const once = reads.mock.calls.length;
      expect(once).toBeGreaterThan(0);
      rerender(<TokenReadout {...props} />);
      rerender(<TokenReadout {...props} />);
      expect(reads.mock.calls.length).toBe(once);

      sheet.textContent = 'p { color: rgb(4, 5, 6) !important; }';
      rerender(<TokenReadout {...props} />);
      expect(await screen.findByText('color ← rgb(4, 5, 6)')).toBeTruthy();
    } finally {
      sheet.remove();
    }
  });
});
