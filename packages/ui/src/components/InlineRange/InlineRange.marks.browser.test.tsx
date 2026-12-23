import '@weasel-js/theme/tokens.css';
import type { CSSProperties } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';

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
