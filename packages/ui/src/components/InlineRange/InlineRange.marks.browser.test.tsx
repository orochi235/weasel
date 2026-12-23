import '@weasel-js/theme/tokens.css';
import type { CSSProperties } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';

// The background's layers are resolved CSS, which jsdom does not compute.

afterEach(cleanup);

const layers = (el: Element) => getComputedStyle(el).backgroundImage.match(/linear-gradient/g)?.length ?? 0;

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

  // `getComputedStyle` answers for a native range's track with the input's own style, so this reads the rules Chromium
  // parsed for the track, and what the input resolves them from.
  test('on an unfilled track are drawn on the track as well, above its paint and its full height', () => {
    const { container } = render(
      <InlineRange aria-label="Width" value={40} fill={false} marks={[0.5]} style={{ '--wzl-range-track-bg': 'rgb(0, 0, 255)' } as CSSProperties} onChange={() => {}} />,
    );
    const el = container.querySelector('input')!;
    const track = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule && rule.selectorText.endsWith('::-webkit-slider-runnable-track'))
      .filter((rule) => el.matches(rule.selectorText.slice(0, -'::-webkit-slider-runnable-track'.length)))
      .map((rule) => rule.style.getPropertyValue('background'))
      .filter((value) => value !== '');
    expect(track.at(-1)).toMatch(/^var\(--wzl-range-stop-marks\), var\(\s*--wzl-range-track-bg/);
    expect(getComputedStyle(el).getPropertyValue('--wzl-range-track-stop-size').trim()).toBe('1px 100%');
  });

  test('measure the fill over the content box, where the thumb travels', () => {
    const { container } = render(<InlineRange aria-label="Width" value={40} marks={[0.5]} onChange={() => {}} />);
    expect(getComputedStyle(container.querySelector('input')!).backgroundOrigin).toBe('content-box, content-box');
  });
});
