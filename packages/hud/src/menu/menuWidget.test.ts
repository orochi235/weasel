import { describe, expect, it, vi } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { bidi } from '@weasel-js/bidi';
import { registerBidi, textEngineGeneration } from '@weasel-js/text';
import type { OpenMenu } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import type { MenuEntry } from '@weasel-js/menu';
import { createMenuWidget } from './menuWidget';
import { THEME_METRICS as m, menuTokens, measureBy } from './menu.fixture';
import { menuMeasureEnv } from './menuEnv';
import { menuPanelMetrics, menuRowSpans } from '@weasel-js/ui-logic';
import { createHud } from '../hud';
import { createLayerDraw } from '../layerDraw';
import type { HudDrawCtx, HudKeyEvent } from '../widget';

const run = vi.fn();
const entries: MenuEntry[] = [
  { kind: 'item', key: 'cut', label: 'Cut', run },
  { kind: 'separator', key: 's' },
  { kind: 'item', key: 'del', label: 'Delete', run, disabled: true },
];
const open: OpenMenu = { seq: 1, source: 'pointer', client: { x: 100, y: 100 }, entries };
const ctx = {
  dims: { width: 800, height: 600 }, defaultFont: 'Inter',
  tokens: menuTokens({ '--wzl-surface-popover': '#222', '--wzl-surface-hover': '#333', '--wzl-fg': '#eee', '--wzl-fg-muted': '#888', '--wzl-border': '#444', '--wzl-shadow': '#0008' }),
  color: () => undefined,
} as never as HudDrawCtx;

function widget(menu: OpenMenu = open) {
  const close = vi.fn();
  const w = createMenuWidget({
    open: menu, close, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
  return { w, close };
}

function keydown(key: string, mods: Partial<HudKeyEvent> = {}): HudKeyEvent {
  return {
    type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    repeat: false, native: null, ...mods,
  };
}

/** Every `color` string anywhere in the commands. */
function colors(cmds: readonly DrawCommand[]): unknown[] {
  const out: unknown[] = [];
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === 'color') out.push(x); else walk(x);
      }
    }
  };
  walk(cmds);
  return out;
}

describe('createMenuWidget links', () => {
  it('runs an href row, then navigates to it', () => {
    window.location.hash = '';
    const ran = vi.fn();
    const link: MenuEntry = { kind: 'item', key: 'docs', label: 'Docs', href: '#docs', run: ran };
    const { w, close } = widget({ ...open, source: 'keyboard', entries: [link] });
    w.onKey!(keydown('Enter'));
    expect(ran).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('#docs');
    expect(close).toHaveBeenCalled();
    window.location.hash = '';
  });
});

it("resolves and follows a link in the canvas's window", () => {
  const assign = vi.fn();
  const frame = { document: { baseURI: 'https://frame.test/app/' }, location: { assign } } as unknown as Window;
  const w = createMenuWidget({
    open: { ...open, source: 'keyboard', entries: [{ kind: 'item', key: 'docs', label: 'Docs', href: 'docs', run }] },
    close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), canvasWindow: () => frame,
    measure: measureBy((t) => t.length * 7), onChange: () => {},
  });
  w.onKey!(keydown('Enter'));
  expect(assign).toHaveBeenCalledExactlyOnceWith('https://frame.test/app/docs');
});

describe('createMenuWidget', () => {
  it('places its panel at the open point and claims every gesture', () => {
    const { w } = widget();
    expect(w.bounds).toMatchObject({ x: 100, y: 100, width: 180 });
    expect(w.claims).toEqual(['pointer', 'doubleClick', 'contextMenu', 'longPress', 'wheel']);
    expect(w.focusable).toBe(true);
    expect(w.accessibleName).toBe('Context menu');
  });

  it('opens above the button it hangs from when the menu asks for the top side', () => {
    const under = { x: 100, y: 400, width: 40, height: 20 };
    const { w } = widget({ ...open, under, side: 'top' });
    expect(w.bounds.y + w.bounds.height).toBe(400);
  });

  it('draws a panel, one row of text per item, and a separator rule', () => {
    const { w } = widget();
    const cmds = w.draw(ctx);
    expect(cmds.filter((c) => c.kind === 'text')).toHaveLength(2);
    expect(cmds.filter((c) => c.kind === 'path')).toHaveLength(2);
  });

  it('draws a highlight behind the hovered row', () => {
    const { w } = widget();
    const before = w.draw(ctx).length;
    w.onPointer({ type: 'hovermove', x: 110, y: 110, native: null });
    expect(w.draw(ctx).length).toBe(before + 1);
  });

  it('paints no highlight behind a disabled row the pointer is over, and paints one the keys moved to', () => {
    const { w } = widget();
    const painted = () => w.draw(ctx).filter((c) => c.kind === 'path' && c.fill?.paint?.kind === 'solid'
      && c.fill.paint.color === '#333').length;
    const del = menuRowSpans(entries, menuPanelMetrics(menuMeasureEnv(ctx.tokens, '', () => 0)))[2]!;
    const y = w.bounds.y + del.y + del.h / 2;
    w.onPointer({ type: 'hovermove', x: 110, y, native: null });
    expect(painted()).toBe(0);
    w.onPointer({ type: 'hoverleave', native: null });
    w.onKey!(keydown('End'));
    expect(painted()).toBe(1);
  });

  it('runs a pressed item through the controller', () => {
    run.mockClear();
    const { w, close } = widget();
    w.onPointer({ type: 'down', x: 110, y: 110, native: null });
    w.onPointer({ type: 'up', x: 110, y: 110, native: null });
    expect(close).toHaveBeenCalled();
    expect(run).toHaveBeenCalled();
  });

  it('ignores a release with no press on it, as when the opening right-click lets go', () => {
    run.mockClear();
    const { w, close } = widget();
    w.onPointer({ type: 'up', x: 110, y: 110, native: null });
    expect(run).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it.each([['its padding', 1], ['a separator', m.padY + m.rowHeight + 1]])('runs no row on a release after a press on %s', (_, dy) => {
    run.mockClear();
    const { w, close } = widget();
    w.onPointer({ type: 'down', x: 110, y: w.bounds.y + dy, native: null });
    w.onPointer({ type: 'up', x: 110, y: 110, native: null });
    expect(run).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it('routes keys to the controller', () => {
    const { w, close } = widget();
    expect(w.onKey!(keydown('Escape'))).toBe(true);
    expect(close).toHaveBeenCalled();
  });

  it('swallows a key held with Ctrl, Meta or Alt without acting on it', () => {
    const { w, close } = widget();
    for (const mods of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      expect(w.onKey!(keydown('Escape', mods))).toBe(true);
    }
    expect(close).not.toHaveBeenCalled();
    expect(w.onKey!({ ...keydown('Escape'), type: 'keyup' })).toBe(false);
  });

  it('opens a submenu beside its row and runs an item in it', () => {
    const inner = vi.fn();
    const { w, close } = widget({
      ...open,
      entries: [
        { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'x', label: 'Inner', run: inner }] },
      ],
    });
    w.onPointer({ type: 'down', x: 110, y: 110, native: null });
    w.onPointer({ type: 'up', x: 110, y: 110, native: null });
    expect(w.bounds).toMatchObject({ x: 100, y: 100, width: 360 });
    const backgrounds = w.draw(ctx).filter((c) => c.kind === 'path' && c.fill && c.stroke);
    expect(backgrounds).toHaveLength(2);
    w.onPointer({ type: 'down', x: 290, y: 110, native: null });
    w.onPointer({ type: 'up', x: 290, y: 110, native: null });
    expect(inner).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });

  it('describes itself as a menu tree: roles, states, and the open submenu under its row', () => {
    const { w } = widget({
      ...open, source: 'keyboard',
      entries: [
        { kind: 'item', key: 'grid', label: 'Grid', checked: true, run },
        { kind: 'separator', key: 's' },
        { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'x', label: 'Inner', run, disabled: true }] },
      ],
    });
    const tree = () => w.accessibleTree!.read();
    expect(tree().children!.map((n) => [n.role, n.active ?? false])).toEqual([
      ['menuitemcheckbox', true], ['separator', false], ['menuitem', false],
    ]);
    expect(tree().children![0]!.checked).toBe(true);
    w.onKey!(keydown('ArrowUp'));
    w.onKey!(keydown('ArrowRight'));
    const more = tree().children![2]!;
    expect(more.expanded).toBe(true);
    expect(more.active).toBeUndefined();
    expect(more.children![0]!.children![0]).toMatchObject({ role: 'menuitem', label: 'Inner', disabled: true, active: true });
  });

  it("names an item by its label and the shortcut drawn beside it, as the DOM menu's row text does", () => {
    const { w } = widget({
      ...open, source: 'keyboard',
      entries: [{ kind: 'item', key: 'save', label: 'Save', shortcut: 'Ctrl+S', run }, { kind: 'item', key: 'x', label: 'X', run }],
    });
    expect(w.accessibleTree!.read().children!.map((n) => n.label)).toEqual(['Save Ctrl+S', 'X']);
  });

  it('marks the current page row current, and no other', () => {
    const { w } = widget({
      ...open, source: 'keyboard',
      entries: [{ kind: 'item', key: 'home', label: 'Home', current: true, run }, { kind: 'item', key: 'about', label: 'About', run }],
    });
    expect(w.accessibleTree!.read().children!.map((n) => n.current)).toEqual(['page', undefined]);
  });

  it('describes a radio row as a menuitemradio', () => {
    const { w } = widget({
      ...open, source: 'keyboard',
      entries: [{ kind: 'item', key: 'a', label: 'A', checked: false, radio: true, run }],
    });
    expect(w.accessibleTree!.read().children![0]).toMatchObject({ role: 'menuitemradio', checked: false });
  });

  it('describes a row by why it is disabled, else by what it does', () => {
    const { w } = widget({
      ...open, source: 'keyboard',
      entries: [
        { kind: 'item', key: 'a', label: 'A', description: 'Does A', run },
        { kind: 'item', key: 'b', label: 'B', description: 'Does B', disabled: true, disabledReason: 'Not now', run },
        { kind: 'text', key: 't', label: 'T', value: 'x', disabled: true, disabledReason: 'Locked', set: () => {} },
        { kind: 'color', key: 'ro', label: 'RO', value: '#000000', disabledReason: 'From the theme' },
        { kind: 'item', key: 'c', label: 'C', run },
      ],
    });
    expect(w.accessibleTree!.read().children!.map((n) => n.description))
      .toEqual(['Does A', 'Not now', 'Locked', 'From the theme', undefined]);
  });

  it('draws every color from a real theme as a concrete value', () => {
    const { w } = widget();
    w.onPointer({ type: 'hovermove', x: 110, y: 110, native: null });
    const themed = { ...ctx, tokens: resolveTheme(weaselTheme) };
    const found = colors(w.draw(themed));
    expect(found.length).toBeGreaterThan(0);
    for (const c of found) {
      expect(typeof c).toBe('string');
      expect(c).not.toMatch(/currentcolor|var\(/i);
    }
  });

  it('asks the hud not to ring it', () => {
    expect(widget().w.focusRing).toBe(false);
  });

  it('clears a submenu row when the pointer moves back onto its parent', () => {
    const { w } = widget({
      ...open,
      entries: [
        { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'x', label: 'Inner', run }] },
      ],
    });
    const highlights = () => w.draw(ctx).filter((c) => c.kind === 'path' && c.fill?.paint?.kind === 'solid'
      && c.fill.paint.color === '#333').length;
    w.onPointer({ type: 'down', x: 110, y: 110, native: null });
    w.onPointer({ type: 'up', x: 110, y: 110, native: null });
    w.onPointer({ type: 'hovermove', x: 290, y: 110, native: null });
    expect(highlights()).toBe(2);
    w.onPointer({ type: 'hovermove', x: 110, y: 110, native: null });
    expect(highlights()).toBe(1);
  });

  it('measures each level once, not on every highlight change', () => {
    const measure = vi.fn(measureBy((t: string) => t.length * 7));
    const w = createMenuWidget({
      open: {
        ...open,
        entries: [
          { kind: 'submenu', key: 'more', label: 'More', entries: [
            { kind: 'item', key: 'x', label: 'Inner', run },
            { kind: 'item', key: 'y', label: 'Other', run },
          ] },
          { kind: 'item', key: 'cut', label: 'Cut', run },
        ],
      },
      close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }), measure, onChange: () => {},
    });
    w.draw(ctx);
    const root = measure.mock.calls.length;
    w.onPointer({ type: 'hovermove', x: 110, y: 110 + 24, native: null });
    w.onPointer({ type: 'hovermove', x: 110, y: 110, native: null });
    w.draw(ctx);
    expect(measure.mock.calls.length).toBe(root);
    w.onPointer({ type: 'down', x: 110, y: 110, native: null });
    w.onPointer({ type: 'up', x: 110, y: 110, native: null });
    const opened = measure.mock.calls.length;
    expect(opened).toBeGreaterThan(root);
    w.onPointer({ type: 'hovermove', x: 290, y: 110, native: null });
    w.onPointer({ type: 'hovermove', x: 290, y: 110 + 24, native: null });
    w.draw(ctx);
    expect(measure.mock.calls.length).toBe(opened);
  });

  it("ends a text row's edit, keeping what was typed, once its submenu closes", () => {
    vi.useFakeTimers();
    try {
      const set = vi.fn();
      const cut = vi.fn();
      const { w } = widget({
        ...open,
        entries: [
          { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'text', key: 'name', label: 'Name', value: 'abc', set }] },
          { kind: 'item', key: 'cut', label: 'Cut', run: cut },
        ],
      });
      w.onPointer({ type: 'down', x: 110, y: 110, native: null });
      w.onPointer({ type: 'up', x: 110, y: 110, native: null });
      w.onPointer({ type: 'down', x: 440, y: 110, native: null });
      w.onPointer({ type: 'up', x: 440, y: 110, native: null });
      expect(w.textInput!.read()).not.toBeNull();
      w.onKey!(keydown('z'));
      w.onPointer({ type: 'hovermove', x: 110, y: 110 + 24, native: null });
      vi.advanceTimersByTime(1000);
      expect(w.bounds.width).toBe(180);
      expect(set).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('z'));
      expect(w.textInput!.read()).toBeNull();
      w.onKey!(keydown('Enter'));
      expect(cut).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops answering once disposed', () => {
    const { w, close } = widget();
    w.dispose();
    expect(w.disposed).toBe(true);
    w.onKey!(keydown('Escape'));
    expect(close).not.toHaveBeenCalled();
  });
});

describe('createMenuWidget text rows on a Mac', () => {
  it('reads Ctrl+A as the start of the line and Cmd+A as select-all, by the key a non-Latin layout types on', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const set = vi.fn();
    const row: MenuEntry = { kind: 'text', key: 'name', label: 'Name', value: 'abc', set };
    const { w } = widget({ ...open, source: 'keyboard', entries: [row] });
    w.onKey!(keydown('Enter'));
    w.onKey!(keydown('ф', { code: 'KeyA', ctrlKey: true }));
    w.onKey!(keydown('x'));
    w.onKey!(keydown('Enter'));
    expect(set).toHaveBeenLastCalledWith('xabc');
    w.onKey!(keydown('Enter'));
    w.onKey!(keydown('a', { code: 'KeyA', metaKey: true }));
    w.onKey!(keydown('y'));
    w.onKey!(keydown('Enter'));
    expect(set).toHaveBeenLastCalledWith('y');
    vi.restoreAllMocks();
  });
});

describe('createMenuWidget clipboard', () => {
  it('lets Mod+C, Mod+X, and Mod+V through while typing, and cuts the selection for the platform', () => {
    const set = vi.fn();
    const row: MenuEntry = { kind: 'text', key: 'name', label: 'Name', value: 'abc', set };
    const { w } = widget({ ...open, source: 'keyboard', entries: [row] });
    w.onKey!(keydown('Enter'));
    for (const k of ['c', 'x', 'v']) expect(w.onKey!(keydown(k, { code: `Key${k.toUpperCase()}`, ctrlKey: true }))).toBe(false);
    w.onKey!(keydown('ArrowLeft', { shiftKey: true }));
    expect(w.textInput!.selection!()).toBe('c');
    expect(w.textInput!.cut!()).toBe('c');
    w.textInput!.insert('XY');
    w.onKey!(keydown('Enter'));
    expect(set).toHaveBeenLastCalledWith('abXY');
  });
});

describe('createMenuWidget kill buffer on a Mac', () => {
  it('yanks into one text row what Ctrl+K cut from another', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const setA = vi.fn(), setB = vi.fn();
    const rows: MenuEntry[] = [
      { kind: 'text', key: 'a', label: 'A', value: 'keep cut', set: setA },
      { kind: 'text', key: 'b', label: 'B', value: 'x', set: setB },
    ];
    const { w } = widget({ ...open, source: 'keyboard', entries: rows });
    w.onKey!(keydown('Enter'));
    for (let i = 0; i < 3; i++) w.onKey!(keydown('b', { code: 'KeyB', ctrlKey: true }));
    w.onKey!(keydown('k', { code: 'KeyK', ctrlKey: true }));
    w.onKey!(keydown('Enter'));
    expect(setA).toHaveBeenLastCalledWith('keep ');
    w.onKey!(keydown('ArrowDown'));
    w.onKey!(keydown('Enter'));
    w.onKey!(keydown('y', { code: 'KeyY', ctrlKey: true }));
    w.onKey!(keydown('Enter'));
    expect(setB).toHaveBeenLastCalledWith('xcut');
    vi.restoreAllMocks();
  });
});

describe('createMenuWidget setEntries', () => {
  const rows = (set: (v: string) => void): MenuEntry[] => [
    { kind: 'text', key: 'name', label: 'Name', value: 'abc', set },
    { kind: 'item', key: 'cut', label: 'Cut', run },
  ];
  const activeKey = (w: ReturnType<typeof widget>['w']) =>
    w.accessibleTree!.read().children?.find((n) => n.active)?.key;

  it('keeps the highlight on the redrawn row of the same key', () => {
    const { w } = widget({ ...open, source: 'keyboard', entries: rows(() => {}) });
    w.onKey!(keydown('ArrowDown'));
    expect(activeKey(w)).toBe('cut');
    w.setEntries(rows(() => {}));
    expect(activeKey(w)).toBe('cut');
  });

  it('keeps a draft across a redraw and writes it once, through the redrawn row', () => {
    const before = vi.fn(), after = vi.fn();
    const { w } = widget({ ...open, source: 'keyboard', entries: rows(before) });
    w.onKey!(keydown('Enter'));
    w.onKey!(keydown('x'));
    w.setEntries(rows(after));
    expect(before).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
    w.onKey!(keydown('Enter'));
    expect(after).toHaveBeenCalledExactlyOnceWith('abcx');
    expect(before).not.toHaveBeenCalled();
  });
});

it('remeasures an open menu when text engines change', () => {
  const before = textEngineGeneration();
  const w = createMenuWidget({
    open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
    measure: measureBy((t) => t.length * (before === textEngineGeneration() ? 7 : 70)), onChange: () => {},
  });
  // The HUD layer watches the text engines for every widget, so a cached menu is drawn again.
  const hud = createHud();
  hud.add(w);
  const draw = createLayerDraw(hud, ctx.defaultFont, { get: () => ({ tokens: ctx.tokens, color: ctx.color }) });
  const dims = { ...ctx.dims, dpr: 1 };
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  draw(null, view, dims);
  const width = w.bounds.width;
  const restore = registerBidi(bidi);
  try {
    draw(null, view, dims);
    expect(w.bounds.width).toBeGreaterThan(width);
  } finally {
    restore();
  }
});

it('discards the draft when an open text row is replaced by a disabled row', () => {
  const set = vi.fn();
  const row = { kind: 'text' as const, key: 'name', label: 'Name', value: 'Name', set };
  const { w } = widget({ ...open, source: 'keyboard', entries: [row] });
  w.onKey!(keydown('Enter'));
  w.onKey!(keydown('x'));
  expect(w.textInput!.read()).not.toBeNull();
  w.setEntries([{ ...row, disabled: true }]);
  expect(w.textInput!.read()).toBeNull();
  w.onKey!(keydown('Enter'));
  expect(set).not.toHaveBeenCalled();
  expect(w.textInput!.read()).toBeNull();
});
