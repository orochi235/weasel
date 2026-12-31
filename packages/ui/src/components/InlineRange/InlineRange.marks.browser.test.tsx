import '@weasel-js/theme/tokens.css';
import type { CSSProperties } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { rangeFlow } from './rangeFlow';
import s from './InlineRange.module.css';

// The background's layers are resolved CSS, which jsdom does not compute.

afterEach(cleanup);

const layers = (el: Element) => getComputedStyle(el).backgroundImage.match(/linear-gradient/g)?.length ?? 0;

async function pixels(el: Element): Promise<ImageData> {
  const img = new Image();
  img.src = `data:image/png;base64,${await page.screenshot({ element: el, save: false })}`;
  await img.decode();
  const ctx = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, img.width, img.height);
}

describe('InlineRange marks', () => {
  test('sit on top of the filled track rather than replacing it', () => {
    const { container } = render(<InlineRange aria-label="Width" value={40} marks={[0.25, 0.5]} onChange={() => {}} />);
    const el = container.querySelector('input')!;
    expect(layers(el)).toBe(3);
    const sizes = getComputedStyle(el).backgroundSize.split(',').map((v) => v.trim());
    expect(sizes).toEqual(['1px 75%', '1px 75%', 'auto']);
  });

  test('alone on an unfilled track, one layer each', () => {
    const { container } = render(<InlineRange aria-label="Width" value={40} fill={false} marks={[0.5]} onChange={() => {}} />);
    expect(layers(container.querySelector('input')!)).toBe(1);
  });

  test('and the fill run from the side the native thumb starts on, by attribute or by CSS', () => {
    const paint = (dir: 'ltr' | 'rtl', direction?: 'ltr' | 'rtl') => {
      const { container, unmount } = render(
        <div dir={dir}><InlineRange aria-label="Width" value={25} marks={[0.25]} style={direction && { direction }} onChange={() => {}} /></div>,
      );
      const style = getComputedStyle(container.querySelector('input')!);
      const out = { image: style.backgroundImage, at: style.backgroundPositionX.split(',')[0].trim() };
      unmount();
      return out;
    };
    const ltr = paint('ltr');
    const rtl = paint('rtl');
    expect(rtl.image).not.toBe(ltr.image);
    expect(rtl.at).not.toBe(ltr.at);
    expect(paint('ltr', 'rtl')).toEqual(rtl);
    expect(paint('rtl', 'ltr')).toEqual(ltr);
  });

  // Read from the pixels: `getComputedStyle` answers for a native range's track with the input's own style, and a rule
  // whose longhands follow a `background` holding `var()` reads back as empty.
  test('on an unfilled track are drawn on the track as well, above its paint and its full height', async () => {
    const paint = { width: 200, '--wzl-range-track-bg': 'rgb(0, 0, 255)', '--wzl-range-mark': 'rgb(255, 0, 0)' } as CSSProperties;
    const { container } = render(<InlineRange aria-label="Width" value={90} fill={false} marks={[0.3]} style={paint} onChange={() => {}} />);
    const { data, width, height } = await pixels(container.querySelector('input')!);
    const at = (x: number, y: number) => data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3);
    const blue = ([r, , b]: Uint8ClampedArray) => b! > 200 && r! < 50;
    const red = ([r, , b]: Uint8ClampedArray) => r! > 200 && b! < 50;
    const columns = Array.from({ length: width }, (_, x) => x);
    // The rows the track covers, read past the mark and well short of the thumb.
    const track = Array.from({ length: height }, (_, y) => y).filter((y) => blue(at(Math.round(width * 0.55), y)));
    expect(track.length).toBeGreaterThan(0);
    expect(track.filter((y) => !columns.some((x) => red(at(x, y))))).toEqual([]);
  });

  test('measure the fill over the content box, where the thumb travels', () => {
    const { container } = render(<InlineRange aria-label="Width" value={40} marks={[0.5]} onChange={() => {}} />);
    expect(getComputedStyle(container.querySelector('input')!).backgroundOrigin).toBe('content-box, content-box');
  });
});

// The fill and the marks against the native thumb, read from the pixels: green thumb, red fill, blue rest, magenta marks.
describe('InlineRange flow', () => {
  type Flow = { direction: 'ltr' | 'rtl'; writingMode: 'horizontal-tb' | 'vertical-rl' | 'vertical-lr' };
  const FLOWS: [string, Flow][] = [
    ['ltr', { direction: 'ltr', writingMode: 'horizontal-tb' }],
    ['rtl', { direction: 'rtl', writingMode: 'horizontal-tb' }],
    ['vertical-rl', { direction: 'ltr', writingMode: 'vertical-rl' }],
    ['vertical-lr', { direction: 'ltr', writingMode: 'vertical-lr' }],
  ];
  const paint = {
    inlineSize: '160px',
    '--wzl-slider-thumb-mix': '100%', '--wzl-accent-fg': 'rgb(0, 200, 0)', '--wzl-bevel-raised': 'none',
    '--wzl-range-fill': 'rgb(255, 0, 0)', '--wzl-range-rest': 'rgb(0, 0, 255)', '--wzl-range-mark': 'rgb(255, 0, 255)',
  } as CSSProperties;

  function mount(flow: Flow, style = paint, className?: string) {
    const { container } = render(
      <div data-flow style={flow}>
        <div style={{ padding: 8 }}><InlineRange aria-label="At" value={25} style={style} className={className} onChange={() => {}} /></div>
        <div style={{ padding: 8 }}><InlineRange aria-label="Marked" value={75} marks={[0.25]} style={style} className={className} onChange={() => {}} /></div>
      </div>,
    );
    const [at, marked] = container.querySelectorAll('input');
    return { root: container.querySelector<HTMLElement>('[data-flow]')!, at: at!, marked: marked! };
  }

  /** Each colour's pixels as distances along the range from the side it starts on, and across it. */
  async function read(el: HTMLInputElement) {
    const style = getComputedStyle(el);
    const flow = rangeFlow(style.writingMode, style.direction);
    const { data, width, height } = await pixels(el);
    const out = { thumb: [] as number[][], fill: [] as number[][], rest: [] as number[][], mark: [] as number[][], length: flow.axis === 'x' ? width : height };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [r, g, b] = data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3);
        const along = flow.axis === 'x' ? (flow.start === 'left' ? x : width - 1 - x) : (flow.start === 'top' ? y : height - 1 - y);
        const across = flow.axis === 'x' ? y : x;
        const at = [along, across];
        if (g! > 150 && r! < 80 && b! < 80) out.thumb.push(at);
        else if (r! > 200 && b! > 200 && g! < 80) out.mark.push(at);
        else if (r! > 200 && g! < 80 && b! < 80) out.fill.push(at);
        else if (b! > 200 && r! < 80 && g! < 80) out.rest.push(at);
      }
    }
    return out;
  }
  const mean = (pts: number[][], i: number) => pts.reduce((sum, p) => sum + p[i]!, 0) / pts.length;

  async function expectFollows(at: HTMLInputElement, marked: HTMLInputElement) {
    const a = await read(at);
    const m = await read(marked);
    const slack = 1.5 * devicePixelRatio;
    expect(a.thumb.length).toBeGreaterThan(0);
    expect(a.fill.length).toBeGreaterThan(0);
    expect(a.rest.length).toBeGreaterThan(0);
    expect(m.mark.length).toBeGreaterThan(0);
    const thumb = mean(a.thumb, 0);
    // The thumb at a quarter, from the side the range starts on.
    expect(thumb / a.length).toBeGreaterThan(0.1);
    expect(thumb / a.length).toBeLessThan(0.4);
    // The fill runs from the start to the thumb, the rest from the thumb on.
    expect(Math.max(...a.fill.map((p) => p[0]!))).toBeLessThan(thumb);
    expect(Math.min(...a.rest.map((p) => p[0]!))).toBeGreaterThan(thumb);
    // The thumb sits centered on the track across it.
    expect(Math.abs(mean(a.thumb, 1) - mean([...a.fill, ...a.rest], 1))).toBeLessThanOrEqual(slack);
    // The quarter mark sits where the thumb does at a quarter.
    expect(Math.abs(mean(m.mark, 0) - thumb)).toBeLessThanOrEqual(slack);
  }

  test.each(FLOWS)('the fill and the marks follow the thumb, %s', async (_, flow) => {
    const { at, marked } = mount(flow);
    await expectFollows(at, marked);
  });

  test.each(FLOWS)('centers bare and sampled range thumbs across the track in %s', async (_, flow) => {
    for (const size of [8, 9]) {
      const style = { ...paint, '--wzl-slider-track-h': '4px', '--wzl-slider-thumb-size': `${size}px`,
        '--wzl-range-track-bg': 'rgb(0, 0, 255)' } as CSSProperties;
      const { container, unmount } = render(
        <div className="lk-root" style={flow}>
          <div style={{ padding: 8 }}><input type="range" className={s.range} style={style} defaultValue={25} /></div>
          <div style={{ padding: 8 }}><InlineRange aria-label="Value" value={25} fill={false} style={style} onChange={() => {}} /></div>
        </div>,
      );
      const [bare, sampled] = container.querySelectorAll('input');
      for (const input of [bare!, sampled!]) {
        const { thumb, rest } = await read(input);
        const fractional = input === bare && size === 9 && flow.writingMode !== 'horizontal-tb';
        expect(Math.abs(mean(thumb, 1) - mean(rest, 1)) / devicePixelRatio).toBeLessThanOrEqual(fractional ? 0.75 : 0.25);
      }
      unmount();
    }
  });

  test.each(FLOWS)('and keep following a stylesheet-only change to %s, with no render', async (_, flow) => {
    const from: Flow = flow.direction === 'ltr' && flow.writingMode === 'horizontal-tb' ? { direction: 'rtl', writingMode: 'horizontal-tb' } : { direction: 'ltr', writingMode: 'horizontal-tb' };
    const { root, at, marked } = mount(from);
    root.style.direction = flow.direction;
    root.style.writingMode = flow.writingMode;
    // The change starts the flow signal's transition in one frame, and `transitionrun` is heard in the next. Counted in
    // frames: a poll's clock also covers the screenshots, which a busy machine takes seconds over.
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    await expectFollows(at, marked);
  });
  test.each(['inline transition', 'class transition', 'hidden'])('keeps following CSS direction with %s', async (mode) => {
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = '.range-without-transition { transition: none; }';
    try {
      const { root, at, marked } = mount(
        { direction: 'ltr', writingMode: 'horizontal-tb' },
        mode === 'inline transition' ? { ...paint, transition: 'none' } : paint,
        mode === 'class transition' ? 'range-without-transition' : undefined,
      );
      const frames = async () => {
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      };
      if (mode === 'hidden') {
        root.style.display = 'none';
        await frames();
      }
      root.style.direction = 'rtl';
      await frames();
      if (mode === 'hidden') {
        root.style.display = '';
        await frames();
      }
      await expectFollows(at, marked);
    } finally {
      sheet.remove();
    }
  });

});
