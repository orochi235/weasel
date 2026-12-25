import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pref } from '@weasel-js/prefs';
import { createMenuHost, type MenuHost } from '@weasel-js/routing';
import { createPaintedCursorState, type CanvasExtensionApi } from '@weasel-js/core';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { attachHud } from '../attach';
import { createHud, type Hud } from '../hud';
import { attachMenuHost } from './attachMenuHost';
import { measureBy } from './menu.fixture';

const immediate = { timing: 'immediate' as const, run: () => {} };

function makeHost(): MenuHost {
  const h = createMenuHost({
    actions: () => [{ id: 'cut', label: 'Cut', invoker: immediate }],
    depsFor: () => undefined, trigger: () => true, activeTool: () => null,
  });
  h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) });
  return h;
}

function makeApi(element: HTMLElement): CanvasExtensionApi {
  return {
    element, surface: null,
    getSurfaceRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    clientToWorld: (x: number, y: number): [number, number] => [x, y],
    requestRedraw: vi.fn(), subscribeFrame: vi.fn(() => () => {}), subscribeBeforePaint: vi.fn(() => () => {}),
    subscribeResume: vi.fn(() => () => {}), hitTestExtras: vi.fn(() => null), registerLayer: vi.fn(() => () => {}),
    getView: vi.fn(() => ({ x: 0, y: 0, scale: { x: 1, y: 1 } })), setView: vi.fn(), subscribeView: vi.fn(() => () => {}),
    getPaintedVersion: vi.fn(() => 0), paintedCursor: createPaintedCursorState(),
    cursorSink: { setBase() {}, setOverride() {} }, getDebug: () => null, canvasKey: {}, pickAt: async () => 0,
    readIds: async () => ({ x: 0, y: 0, width: 0, height: 0, data: new Uint32Array(0) }), readIdsSync: () => null, worker: null,
  };
}

function press(el: Element, x: number, y: number): void {
  const win = el.ownerDocument.defaultView!;
  const ev = new win.Event('pointerdown', { bubbles: true, cancelable: true }) as PointerEvent;
  Object.assign(ev, { clientX: x, clientY: y, pointerId: 1, button: 0 });
  el.dispatchEvent(ev);
}

let hud: Hud;
let host: MenuHost;
let cleanup: (() => void)[];

beforeEach(() => { hud = createHud(); host = makeHost(); cleanup = []; });
afterEach(() => { for (const f of cleanup.reverse()) f(); });

/** A canvas in `doc` with `hud` attached to it, and a menu host on that hud. */
function mount(doc: Document): HTMLCanvasElement {
  const el = doc.createElement('canvas');
  el.tabIndex = 0;
  doc.body.appendChild(el);
  const unhud = attachHud(makeApi(el), hud, { font: 'sans-serif', theme: resolveTheme(weaselTheme) });
  const detach = attachMenuHost(hud, host, { measure: measureBy(() => 40) });
  cleanup.push(() => el.remove(), unhud, detach);
  return el;
}

describe('attachMenuHost outside presses', () => {
  it('closes a menu opened from a DOM button on a press on another DOM button, with the canvas never focused', () => {
    mount(document);
    const opener = document.createElement('button');
    const other = document.createElement('button');
    document.body.append(opener, other);
    cleanup.push(() => { opener.remove(); other.remove(); });
    opener.focus();
    host.open({ menu: 'row', client: { x: 10, y: 10 } });
    press(other, 600, 500);
    expect(host.current()).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('closes on a press on a control that keeps focus off itself, and not on a press on the menu', () => {
    const el = mount(document);
    el.focus();
    const tool = document.createElement('button');
    tool.addEventListener('pointerdown', (e) => e.preventDefault());
    document.body.append(tool);
    cleanup.push(() => tool.remove());
    host.open({ menu: 'row', client: { x: 10, y: 10 } });
    press(el, 20, 20);
    expect(host.current()).not.toBeNull();
    press(tool, 600, 500);
    expect(host.current()).toBeNull();
  });
});

describe('attachMenuHost on a canvas in an iframe', () => {
  it("closes its menu on a wheel outside it in the iframe's window", () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    cleanup.push(() => frame.remove());
    const win = frame.contentWindow! as Window & typeof globalThis;
    mount(win.document);
    expect(hud.canvasWindow()).toBe(win);
    host.open({ menu: 'row', client: { x: 10, y: 10 } });
    win.dispatchEvent(new win.WheelEvent('wheel', { clientX: 20, clientY: 20 }));
    expect(host.current()).not.toBeNull();
    win.dispatchEvent(new win.WheelEvent('wheel', { clientX: 600, clientY: 500 }));
    expect(host.current()).toBeNull();
  });

  it('listens on the global window while the hud is unbound', () => {
    const detach = attachMenuHost(hud, host, { toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), measure: measureBy(() => 40) });
    cleanup.push(detach);
    expect(hud.canvasWindow()).toBeNull();
    host.open({ menu: 'row', client: { x: 10, y: 10 } });
    window.dispatchEvent(new Event('resize'));
    expect(host.current()).toBeNull();
  });
});
