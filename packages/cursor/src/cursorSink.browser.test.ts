import { afterEach, expect, it } from 'vitest';
import { createCursorSink } from './cursorSink';
import { createPaintedCursorState } from './paintedCursorState';

const ring = { kind: 'painted', glyph: 'brush', angle: 0, worldRadius: 12 } as const;
const css = (value: string) => ({ kind: 'css', css: value }) as const;

let el: HTMLDivElement;
afterEach(() => el?.remove());

function setup(withLayer: boolean) {
  el = document.createElement('div');
  document.body.append(el);
  const painted = createPaintedCursorState();
  painted.setPointer(5, 5);
  const sink = createCursorSink({ element: () => el, painted: () => (withLayer ? painted : undefined) });
  return { painted, sink };
}

it('keeps a painted base drawn under an override the browser refuses', () => {
  const { painted, sink } = setup(true);
  sink.setBase(ring);
  sink.setOverride(css('grabing'));
  expect(painted.active()).toBe(true);
  expect(el.style.cursor).toBe('none');
});

it('shows a CSS base under an override the browser refuses', () => {
  const { sink } = setup(false);
  sink.setBase(css('crosshair'));
  sink.setOverride(css('grabing'));
  expect(el.style.cursor).toBe('crosshair');
});

it('shows the rest cursor for a base the browser refuses', () => {
  const { sink } = setup(false);
  sink.setBase(css('grabing'), 'help');
  expect(el.style.cursor).toBe('help');
});

it('falls back to the base when a refused override replaces a good one, keeping an important priority it found', () => {
  const { sink } = setup(false);
  el.style.setProperty('cursor', 'wait', 'important');
  sink.setBase(css('crosshair'));
  sink.setOverride(css('grab'));
  expect(el.style.cursor).toBe('grab');
  sink.setOverride(css('grabing'));
  expect(el.style.cursor).toBe('crosshair');
  sink.release!();
  expect(el.style.cursor).toBe('wait');
  expect(el.style.getPropertyPriority('cursor')).toBe('important');
});
