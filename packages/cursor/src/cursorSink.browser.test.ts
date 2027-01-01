import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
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

describe('an element that observes its style', () => {
  class CursorObserver extends HTMLElement {
    static observedAttributes = ['style'];
    onStyle: (() => void) | null = null;
    attributeChangedCallback() { this.onStyle?.(); }
  }
  customElements.define('cursor-observer', CursorObserver);

  function observer() {
    const host = new CursorObserver();
    document.body.append(host);
    onTestFinished(() => host.remove());
    host.style.cursor = 'help';
    return { host, sink: createCursorSink({ element: () => host, painted: () => undefined }) };
  }

  it.each([['grab', 'grab'], ['grabing', 'crosshair']])('settles when it reasserts %s on every change', (value, showing) => {
    const { host, sink } = observer();
    sink.setBase(css('crosshair'));
    host.onStyle = () => sink.setOverride(css(value));
    sink.setOverride(css(value));
    expect(host.style.cursor).toBe(showing);
    host.onStyle = null;
    sink.setOverride(null);
    expect(host.style.cursor).toBe('crosshair');
    sink.release!();
    expect(host.style.cursor).toBe('help');
  });

  it('is never shown a cursor only to ask whether it takes it', () => {
    const { host, sink } = observer();
    const seen: string[] = [];
    host.onStyle = () => { seen.push(host.style.cursor); };
    sink.setBase(css('grab'), 'wait');
    expect(new Set(seen)).toEqual(new Set(['grab']));
  });

  it.each(['clear', 'release'] as const)("keeps a cursor it put over the sink's, the first time included, on %s", (operation) => {
    const { host, sink } = observer();
    host.onStyle = () => { if (host.style.cursor === 'grab') host.style.cursor = 'wait'; };
    if (operation === 'release') sink.setBase(css('grab'));
    else sink.setOverride(css('grab'));
    expect(host.style.cursor).toBe('wait');
    if (operation === 'release') sink.release!();
    else sink.setOverride(null);
    expect(host.style.cursor).toBe('wait');
  });
});

it('uses the destination document verdict after adoption', () => {
  const quirks = new DOMParser().parseFromString('<div></div>', 'text/html');
  const standard = document.implementation.createHTMLDocument();
  const host = quirks.createElement('div');
  const painted = createPaintedCursorState();
  const sink = createCursorSink({ element: () => host, painted: () => painted });
  const legacy = css('hand');
  sink.setBase(ring);
  sink.setOverride(legacy);
  expect(host.style.cursor).toBe('pointer');
  standard.adoptNode(host);
  host.style.cursor = '';
  sink.setOverride(legacy);
  expect(host.style.cursor).toBe('none');
  expect(painted.active()).toBe(true);
});
