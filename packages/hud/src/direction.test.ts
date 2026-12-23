// @vitest-environment jsdom
/** A HUD that reads right to left: what it draws through ui-logic's measures sits, and is hit, from the right. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OpenMenu } from '@weasel-js/core';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/core/renderer';
import type { MenuEntry } from '@weasel-js/menu';
import type { CanvasExtensionApi, RenderLayer } from '@weasel-js/core';
import { attachHud, type AttachHudOptions } from './attach';
import { createHud } from './hud';
import { measureBy, menuTokens, THEME_METRICS as m } from './menu/menu.fixture';
import { createMenuWidget } from './menu/menuWidget';
import { textWidth } from './menu/textWidth';
import { createButton } from './widgets/button';
import { createList } from './widgets/list/list';
import type { HudDrawCtx, HudKeyEvent, Widget } from './widget';

const ctxIn = (direction: 'ltr' | 'rtl'): HudDrawCtx => ({
  dims: { width: 800, height: 600 }, defaultFont: 'D', color: () => '#000000', tokens: menuTokens(), direction,
});

const flat = (cmds: readonly DrawCommand[]): DrawCommand[] => cmds.flatMap((c) => (c.kind === 'group' ? flat(c.children) : [c]));
const textOf = (c: TextDrawCommand): string => c.runs.map((r) => r.text).join('');
const texts = (cmds: readonly DrawCommand[]) => flat(cmds).filter((c): c is TextDrawCommand => c.kind === 'text');
const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});

/** The left edge of the text drawn as `label`, its block aligned in its box. */
function leftOf(w: Widget, label: string, direction: 'ltr' | 'rtl', width: number): number {
  const c = texts(w.draw(ctxIn(direction))).find((t) => textOf(t) === label)!;
  return c.style?.align === 'right' ? c.x + (c.maxWidth ?? 0) - width : c.x;
}

describe('a HUD widget reading right to left', () => {
  it("sets a list row's label against the right, past its leading decoration", () => {
    const list = createList({
      id: 'l', x: 10, y: 10, width: 200, rows: [{ id: 'a', label: 'Alpha', swatch: '#ff0000', leadingWidth: 12 }], onChange: () => {},
    });
    const w = textWidth('Alpha', Number(texts(list.draw(ctxIn('ltr')))[0]!.style!.fontSize), 'D');
    const ltr = leftOf(list, 'Alpha', 'ltr', w) - 10;
    const rtl = leftOf(list, 'Alpha', 'rtl', w) - 10;
    expect(rtl).toBeCloseTo(200 - ltr - w, 6);
  });

  it("keeps a button's lone label centered", () => {
    const cmd = (direction: 'ltr' | 'rtl') => {
      const b = createButton({ id: 'b', x: 0, y: 0, width: 120, height: 28, label: 'Go' });
      return texts(b.draw(ctxIn(direction)))[0]!.x;
    };
    expect(cmd('rtl')).toBeCloseTo(cmd('ltr'), 6);
  });
});

function menu(entries: MenuEntry[]) {
  const open: OpenMenu = { seq: 1, source: 'keyboard', client: { x: 400, y: 100 }, entries };
  return createMenuWidget({
    open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
}

describe('a HUD menu reading right to left', () => {
  const item: MenuEntry = { kind: 'item', key: 'cut', label: 'Cut', shortcut: 'X', run: () => {} };

  it('opens to the left of its anchor, its labels at the right and its shortcuts at the left', () => {
    const w = menu([item]);
    w.draw(ctxIn('rtl'));
    const b = w.bounds;
    expect(b.x + b.width).toBe(400);
    expect(leftOf(w, 'Cut', 'rtl', 21)).toBeCloseTo(b.x + b.width - m.padX - m.iconSize - m.gap - 21, 6);
    expect(leftOf(w, 'X', 'rtl', 7)).toBeCloseTo(b.x + m.padX, 6);
  });

  it('opens a submenu to the left with ArrowLeft, and closes it with ArrowRight', () => {
    const w = menu([{ kind: 'submenu', key: 'more', label: 'More', entries: [item] }]);
    w.draw(ctxIn('rtl'));
    const alone = w.bounds;
    w.onKey!(keydown('ArrowRight'));
    expect(w.bounds).toEqual(alone);
    w.onKey!(keydown('ArrowLeft'));
    expect(w.bounds.x).toBeLessThan(alone.x);
    expect(w.bounds.x + w.bounds.width).toBe(alone.x + alone.width);
    w.onKey!(keydown('ArrowRight'));
    expect(w.bounds).toEqual(alone);
  });

  it("steps a number row from the chips at its left, plus first", () => {
    const set = vi.fn();
    const w = menu([{ kind: 'number', key: 'zoom', label: 'Zoom', value: 2, min: 0, max: 100, step: 1, set }]);
    w.draw(ctxIn('rtl'));
    const at = { x: w.bounds.x + m.padX + m.rowHeight / 2, y: w.bounds.y + m.padY + m.rowHeight / 2 };
    w.onPointer({ type: 'down', ...at, native: null });
    w.onPointer({ type: 'up', ...at, native: null });
    expect(set).toHaveBeenCalledWith(3);
    w.dispose();
  });

  it('types into a text row at its left, the caret in view however long the text', () => {
    const w = menu([{ kind: 'text', key: 'name', label: 'Name', value: 'abc', set: () => {} }]);
    w.draw(ctxIn('rtl'));
    const b = w.bounds;
    expect(leftOf(w, 'abc', 'rtl', 21)).toBeLessThan(b.x + b.width / 2);
    w.onKey!(keydown('Enter'));
    const caret = () => { w.draw(ctxIn('rtl')); return w.textInput!.read()!.rect.x - b.x; };
    w.onKey!(keydown('End'));
    expect(caret()).toBeCloseTo(m.padX + 3 + 21 + 1, 6);
    for (const ch of 'a much longer name than its column holds') w.onKey!(keydown(ch));
    const column = m.padX + Math.max(21 + 3, m.font.size * 7);
    expect(caret()).toBeLessThan(column);
    expect(caret()).toBeGreaterThan(column - 10);
    w.onKey!(keydown('Home'));
    expect(caret()).toBeCloseTo(m.padX + 3 + 1, 6);
  });
});

it("reads a menu the way its opener does, over the HUD's own direction", () => {
  const entries: MenuEntry[] = [
    { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'x', label: 'X', run: () => {} }] },
  ];
  const opened = (dir?: 'ltr' | 'rtl') => createMenuWidget({
    open: { seq: 1, source: 'keyboard', client: { x: 400, y: 100 }, entries, ...(dir ? { dir } : {}) }, close: () => {},
    toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
  const own = opened('rtl'), huds = opened();
  expect(own.bounds.x + own.bounds.width).toBe(400);
  expect(own.draw(ctxIn('ltr'))).toEqual(huds.draw(ctxIn('rtl')));
  own.onKey!(keydown('ArrowLeft'));
  expect(own.accessibleTree!.read().children![0]!.expanded).toBe(true);
  expect(own.bounds.x).toBeLessThan(huds.bounds.x);
});

describe("the direction a HUD's widgets are drawn in", () => {
  afterEach(() => { document.body.replaceChildren(); });

  function attached(options: AttachHudOptions, dir?: string) {
    const element = document.createElement('canvas');
    if (dir) element.style.direction = dir;
    document.body.append(element);
    let layer!: RenderLayer<unknown>;
    const api = {
      element, requestRedraw: () => {}, registerLayer: (l: RenderLayer<unknown>) => { layer = l; return () => {}; },
      subscribeFrame: () => () => {}, getView: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), clientToWorld: (x: number, y: number) => [x, y],
      getSurfaceRect: () => ({ width: 100, height: 100 }),
    } as unknown as CanvasExtensionApi;
    const hud = createHud();
    const seen: HudDrawCtx['direction'][] = [];
    const probe = {
      id: 'p', bounds: { x: 0, y: 0, width: 1, height: 1 }, hidden: false, disposed: false, deps: () => [0],
      draw: (ctx: HudDrawCtx) => { seen.push(ctx.direction); return []; }, hitTest: () => false, onPointer: () => {}, dispose: () => {},
    } as unknown as Widget;
    hud.add(probe);
    const detach = attachHud(api, hud, { font: 'D', ...options });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const dims = { width: 100, height: 100, dpr: 1 };
    return { element, detach, draw: () => { const deps = layer.deps!(undefined, view, dims); layer.draw!(undefined, view, dims); return deps; }, seen };
  }

  it("is the canvas element's own, and a change of it redraws a cached widget", () => {
    const a = attached({}, 'rtl');
    const first = a.draw();
    expect(a.draw()).toBe(first);
    expect(a.seen).toEqual(['rtl']);
    a.element.style.direction = 'ltr';
    expect(a.draw()).not.toBe(first);
    expect(a.seen).toEqual(['rtl', 'ltr']);
    a.detach();
  });

  it('is the one given, over the element', () => {
    const a = attached({ direction: 'ltr' }, 'rtl');
    a.draw();
    expect(a.seen).toEqual(['ltr']);
    a.detach();
  });
});
