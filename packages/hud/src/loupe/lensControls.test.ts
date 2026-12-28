import { describe, expect, it } from 'vitest';
import type { LoupeMode } from '@weasel-js/loupe';
import { createIconRegistry, toIconRef, toIconSpec } from '@weasel-js/icons';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createHud } from '../hud';
import { createLayerDeps } from '../layerDeps';
import type { HudDrawCtx, WidgetBounds } from '../widget';
import { createWindow } from '../widgets/window/window';
import { createLoupeModel, type LoupeSurface } from '@weasel-js/loupe';
import { lensAimInput } from './aimInput';
import { addLensControls, addLoupeControls } from './lensControls';
import { createModeSwitch } from './modeSwitch';
import { LABEL_GAP, RIM_GAP, rimOf, type RimPart } from './rimTracks';
import { createZoomTrack } from './zoomTrack';
import { textWidth } from '../menu/textWidth';
import type { DrawCommand, TextDrawCommand } from '@weasel-js/core/renderer';

const B = { x: 0, y: 0, width: 200, height: 200 };
/** No canvas known: the controls stand below. */
const rimIn = (b: WidgetBounds, round: boolean) => rimOf(b, round, { width: 0, height: 0 });
const trackIn = (b: WidgetBounds, round: boolean, part: RimPart) => rimIn(b, round).track(part);
const round = () => createWindow({ id: 'w', title: 'Loupe', shape: 'round', ...B });
const at = (type: 'down' | 'move' | 'up', x: number, y: number) => ({ type, x, y, native: null });
const shown = () => true;
const textOf = (t: TextDrawCommand) => t.runs.map((r) => r.text).join('');
const noCtx = {} as HudDrawCtx;

describe('the ring', () => {
  it('runs outside the rim, the zoom from the lower left through 6 o’clock, then the switch', () => {
    for (const part of ['zoom', 'mode'] as const) {
      for (const f of [0, 0.5, 1]) {
        const p = trackIn(B, true, part).at(f).point;
        expect(Math.hypot(p.x - 100, p.y - 100)).toBeCloseTo(100 + RIM_GAP);
      }
    }
    expect(trackIn(B, true, 'zoom').at(0).point.x).toBeLessThan(100);
    expect(trackIn(B, true, 'mode').at(0).point.x).toBeGreaterThan(trackIn(B, true, 'zoom').at(1).point.x);
  });
});

describe.each([['round', true], ['rect', false]] as const)('the controls round a %s lens', (shape, isRound) => {
  const canvas = { width: 420, height: 320 };
  const onCanvas = () => {
    const hud = createHud();
    hud.bind({ requestRedraw: () => {}, subscribeFrame: () => () => {}, size: () => canvas });
    const win = createWindow({ id: 'w', title: 'Loupe', shape, ...B });
    const factors: number[] = [];
    const controls = addLensControls({
      hud, win, round: isRound, stops: [1, 2, 4], requestRedraw: () => {},
      mode: () => 'vector', setMode: () => {}, factor: () => 2, setFactor: (f) => { factors.push(f); },
      aimMode: () => 'follow', aim: () => ({ x: 0, y: 0 }), pinAt: () => {}, setAimMode: () => {}, keepAim: () => () => {},
    });
    return { hud, win, controls, factors };
  };

  it('stay on the canvas and off one another, wherever on it the lens is', () => {
    const { hud, win, controls } = onCanvas();
    const inside = (p: { x: number; y: number }, by: number) =>
      p.x >= by - 0.01 && p.y >= by - 0.01 && p.x <= canvas.width - by + 0.01 && p.y <= canvas.height - by + 0.01;
    for (const side of [80, 160, 260]) {
      for (const fx of [0, 0.1, 0.5, 0.9, 1]) {
        for (const fy of [0, 0.1, 0.5, 0.9, 1]) {
          const b = { x: fx * (canvas.width - side), y: fy * (canvas.height - side), width: side, height: side };
          win.setBounds(b);
          controls.pointerAt({ x: b.x + side / 2, y: b.y + side / 2 });
          const rim = rimOf(b, isRound, canvas);
          expect({ b, dock: inside(rim.dock, 12) }).toEqual({ b, dock: true });
          for (const f of [0, 0.25, 0.5, 0.75, 1]) {
            expect({ b, f, zoom: inside(rim.track('zoom').at(f).point, 0) }).toEqual({ b, f, zoom: true });
            expect({ b, f, label: inside(rim.track('zoom', LABEL_GAP).at(f).point, 0) }).toEqual({ b, f, label: true });
          }
          const taken = (p: { x: number; y: number }) => hud.widgets().filter((w) => w.hitTest(p.x, p.y)).map((w) => w.id);
          for (const f of [0.05, 0.45, 0.55, 0.95]) expect(taken(rim.track('mode').at(f).point)).toEqual(['w:mode']);
          expect(taken(rim.dock)).toEqual(['w:pin']);
          expect(taken(rim.track('zoom').at(0.5).point)).toEqual(['w:zoom']);
        }
      }
    }
  });

  it('stand above a lens at the bottom of the canvas, and below any other', () => {
    const b = { x: 100, y: 100, width: 100, height: 100 };
    const centerOf = (y: number) => rimOf({ ...b, y }, isRound, canvas).track('zoom').at(0.9).point.y;
    expect(centerOf(100)).toBeGreaterThan(150);
    expect(centerOf(220)).toBeLessThan(270);
    expect(rimOf({ ...b, y: 220 }, isRound, { width: 0, height: 0 }).side).toBe('below');
  });

  it('keep the side they were pressed on until let go', () => {
    const { hud, win, controls, factors } = onCanvas();
    win.setBounds({ x: 100, y: 100, width: 100, height: 100 });
    controls.pointerAt({ x: 150, y: 150 });
    const zoom = hud.widgets().find((w) => w.id === 'w:zoom')!;
    const start = rimOf(win.bounds, isRound, canvas).track('zoom').at(0).point;
    zoom.onPointer(at('down', start.x, start.y));
    win.setBounds({ x: 100, y: 220, width: 100, height: 100 });
    const held = rimOf(win.bounds, isRound, canvas, 'below').track('zoom').at(1).point;
    zoom.onPointer(at('move', held.x, held.y));
    expect(zoom.hitTest(held.x, held.y)).toBe(true);
    expect(factors).toEqual([1, 4]);
    zoom.onPointer(at('up', held.x, held.y));
    expect(zoom.hitTest(held.x, held.y)).toBe(false);
  });

  it('take no press inside the mode switch’s segments, at any size', () => {
    for (const side of [80, 90, 110, 140, 200, 400]) {
      const hud = createHud();
      const win = createWindow({ id: 'w', title: 'Loupe', shape, ...B, width: side, height: side });
      const controls = addLensControls({
        hud, win, round: isRound, stops: [1, 2, 4], requestRedraw: () => {},
        mode: () => 'vector', setMode: () => {}, factor: () => 2, setFactor: () => {},
        aimMode: () => 'follow', aim: () => ({ x: 0, y: 0 }), pinAt: () => {}, setAimMode: () => {}, keepAim: () => () => {},
      });
      controls.pointerAt({ x: 40, y: 40 });
      const track = trackIn(win.bounds, isRound, 'mode');
      for (let f = 0.02; f < 0.99; f += 0.02) {
        if (Math.abs(f - 0.5) < 0.02) continue;
        const { point, normal } = track.at(f);
        for (const across of [-9.5, 0, 9.5]) {
          const p = { x: point.x + normal.x * across, y: point.y + normal.y * across };
          const taken = hud.widgets().filter((w) => w !== win && w.hitTest(p.x, p.y)).map((w) => w.id);
          expect({ side, f, across, taken }).toEqual({ side, f, across, taken: ['w:mode'] });
        }
      }
    }
  });
});

describe('the mode switch', () => {
  it('switches to the segment clicked', () => {
    let mode: LoupeMode = 'vector';
    const win = round();
    const sw = createModeSwitch('m', { win, rim: () => rimIn(win.bounds, true), shown, mode: () => mode, setMode: (m) => { mode = m; } });
    const pixel = trackIn(win.bounds, true, 'mode').at(0.75).point;
    expect(sw.hitTest(pixel.x, pixel.y)).toBe(true);
    sw.onPointer(at('down', pixel.x, pixel.y));
    sw.onPointer(at('up', pixel.x, pixel.y));
    expect(mode).toBe('pixel');
  });

  it('hides with its window', () => {
    const win = round();
    const sw = createModeSwitch('m', { win, rim: () => rimIn(win.bounds, true), shown, mode: () => 'vector', setMode: () => {} });
    win.setHidden(true);
    expect(sw.hidden).toBe(true);
  });
});

describe('the zoom', () => {
  const stops = [1, 2, 4, 8, 16, 32, 64];

  it('sets the factor to the stop nearest a press on its band, and follows a drag', () => {
    let factor = 8;
    const win = round();
    const zoom = createZoomTrack('z', { win, rim: () => rimIn(win.bounds, true), shown, stops, factor: () => factor, setFactor: (f) => { factor = f; } });
    const track = trackIn(win.bounds, true, 'zoom');
    const first = track.at(0).point;
    expect(zoom.hitTest(first.x, first.y)).toBe(true);
    zoom.onPointer(at('down', first.x, first.y));
    expect(factor).toBe(1);
    const last = track.at(1).point;
    zoom.onPointer(at('move', last.x, last.y));
    expect(factor).toBe(64);
    zoom.onPointer(at('up', last.x, last.y));
  });

  it('puts the factor back when a drag is canceled, with or without a point', () => {
    let factor = 8;
    const rim = rimIn(B, true);
    const zoom = createZoomTrack('z', { win: round(), rim: () => rim, shown, stops, factor: () => factor, setFactor: (f) => { factor = f; } });
    const track = trackIn(round().bounds, true, 'zoom');
    for (const cancel of [{ type: 'cancel', native: null }, { type: 'cancel', x: 0, y: 0, native: null }] as const) {
      const before = zoom.deps!(noCtx);
      zoom.onPointer(at('down', track.at(0).point.x, track.at(0).point.y));
      zoom.onPointer(at('move', track.at(1).point.x, track.at(1).point.y));
      expect(factor).toBe(64);
      zoom.onPointer(cancel as never);
      expect(factor).toBe(8);
      expect(zoom.deps!(noCtx)).toEqual(before);
    }
  });

  it('ends a release safely when its final factor change hides the window', () => {
    let factor = 2;
    const win = round();
    const hud = createHud();
    addLensControls({
      hud, win, round: true, stops: [1, 2, 4], requestRedraw: () => {},
      mode: () => 'vector', setMode: () => {}, factor: () => factor,
      setFactor: (next) => {
        factor = next;
        if (next === 4) win.setHidden(true);
      },
      aimMode: () => 'follow', aim: () => ({ x: 0, y: 0 }), pinAt: () => {}, setAimMode: () => {}, keepAim: () => () => {},
    });
    const zoom = hud.widgets().find((w) => w.id === 'w:zoom')!;
    const track = trackIn(win.bounds, true, 'zoom');
    const start = track.at(0.5).point;
    const end = track.at(1).point;
    zoom.onPointer(at('down', start.x, start.y));
    zoom.onPointer(at('up', end.x, end.y));
    expect(win.hidden).toBe(true);
    expect(factor).toBe(2);
  });

  it('labels the current stop and as many others as fit without touching, at any size', () => {
    const labelsOf = (cmds: readonly DrawCommand[]) => {
      const at = new Map<number, number>();
      for (const c of cmds) {
        if (c.kind !== 'group' || !c.transform) continue;
        const width = c.children.reduce((w, t) => w + (t.kind === 'text' ? textWidth(textOf(t), Number(t.style.fontSize), 'D') : 0), 0);
        // Each label's fill follows its halo, on the same spot.
        at.set(c.transform[6]!, width);
      }
      return [...at].map(([x, width]) => ({ x, width })).sort((a, b) => a.x - b.x);
    };
    const drawnAt = (width: number, factor: number) => {
      const win = createWindow({ id: 'w', title: 'Loupe', ...B, width });
      const zoom = createZoomTrack('z', { win, rim: () => rimIn(win.bounds, false), shown, stops, factor: () => factor, setFactor: () => {} });
      const ctx = { dims: { width: 800, height: 600 }, defaultFont: 'D', tokens: resolveTheme(weaselTheme), color: () => undefined };
      return { labels: labelsOf(zoom.draw(ctx as unknown as HudDrawCtx)), track: trackIn(win.bounds, false, 'zoom') };
    };
    for (const width of [80, 120, 220, 300, 600]) {
      for (const [i, factor] of stops.entries()) {
        const { labels, track } = drawnAt(width, factor);
        const current = track.at(i / 6).point.x;
        expect(labels.some((l) => Math.abs(l.x - current) < 0.01)).toBe(true);
        labels.slice(1).forEach((l, n) => { expect(l.x - labels[n]!.x).toBeGreaterThan((l.width + labels[n]!.width) / 2); });
      }
    }
    expect(drawnAt(600, 8).labels).toHaveLength(stops.length);
  });

  it('leaves the lens itself to the lens', () => {
    const zoom = createZoomTrack('z', { win: round(), rim: () => rimIn(B, true), shown, stops, factor: () => 8, setFactor: () => {} });
    expect(zoom.hitTest(100, 100)).toBe(false);
  });
});

it('draws the ring’s icons again when one is registered or replaced', () => {
  const hud = createHud();
  const win = round();
  const icons = createIconRegistry();
  const controls = addLensControls({
    hud, win, round: true, stops: [1, 2, 4], requestRedraw: () => {}, icons, pinIcon: toIconSpec('ui:pin')!, modeIcons: { pixel: toIconSpec('ui:grid')! },
    mode: () => 'vector', setMode: () => {}, factor: () => 2, setFactor: () => {},
    aimMode: () => 'follow', aim: () => ({ x: 0, y: 0 }), pinAt: () => {}, setAimMode: () => {}, keepAim: () => () => {},
  });
  controls.pointerAt({ x: 100, y: 100 });
  const depsOf = createLayerDeps(hud);
  const ctx = {
    dims: { width: 800, height: 600 }, defaultFont: 'D', tokens: resolveTheme(weaselTheme), color: () => undefined,
  } as unknown as HudDrawCtx;
  const glyph = (body: string) => ({ body, group: 'g', tags: [] });
  let last = depsOf(ctx);
  expect(depsOf(ctx)).toBe(last);
  for (const change of [
    () => icons.add({ namespace: 'ui', owner: 'test', icons: { pin: glyph('<path d="M0 0H1"/>') } }),
    () => icons.override(toIconRef('ui:pin')!, glyph('<path d="M0 0H2"/>')),
    () => icons.override(toIconRef('ui:grid')!, glyph('<path d="M0 0H3"/>')),
  ]) {
    change();
    const next = depsOf(ctx);
    expect(next).not.toBe(last);
    last = next;
  }
});

it('shows the controls only while the pointer is near the lens', () => {
  const hud = createHud();
  const win = round();
  const controls = addLensControls({
    hud, win, round: true, stops: [1, 2, 4], requestRedraw: () => {},
    mode: () => 'vector', setMode: () => {}, factor: () => 2, setFactor: () => {},
    aimMode: () => 'follow', aim: () => ({ x: 0, y: 0 }), pinAt: () => {}, setAimMode: () => {}, keepAim: () => () => {},
  });
  const ring = hud.widgets();
  expect(ring.every((w) => w.hidden)).toBe(true);
  controls.pointerAt({ x: 100, y: 100 });
  expect(ring.every((w) => !w.hidden)).toBe(true);
  controls.pointerAt({ x: 600, y: 600 });
  expect(ring.every((w) => w.hidden)).toBe(true);
  controls.remove();
  expect(hud.widgets()).toHaveLength(0);
});

it('shows or hides the controls as the window moves to or from a pointer that holds still', () => {
  const hud = createHud();
  const win = round();
  const controls = addLensControls({
    hud, win, round: true, stops: [1, 2, 4], requestRedraw: () => {},
    mode: () => 'vector', setMode: () => {}, factor: () => 2, setFactor: () => {},
    aimMode: () => 'follow', aim: () => ({ x: 0, y: 0 }), pinAt: () => {}, setAimMode: () => {}, keepAim: () => () => {},
  });
  const ring = hud.widgets();
  controls.pointerAt({ x: 100, y: 100 });
  win.setBounds({ ...B, x: 600 });
  expect(ring.every((w) => w.hidden)).toBe(true);
  win.setBounds(B);
  expect(ring.every((w) => !w.hidden)).toBe(true);
});

it('says it is moving only while a drag moves it', () => {
  const win = round();
  win.onPointer(at('down', 100, 100));
  expect(win.moving).toBe(false);
  win.onPointer(at('move', 130, 100));
  expect(win.moving).toBe(true);
  win.onPointer(at('up', 130, 100));
  expect(win.moving).toBe(false);
});

it('puts a canceled pin drag back on the content the pin held, though the camera moved during it', () => {
  const camera = { pan: 0 };
  const surface: LoupeSurface = {
    lens: () => ({ x: 0, y: 0, width: 200, height: 200 }), inLens: () => true, covers: () => false, sample: () => null,
    hidden: () => false, gone: () => false, changed: () => {},
    content: { worldAt: (p) => ({ x: p.x + camera.pan, y: p.y }), pointFor: (w) => ({ x: w.x - camera.pan, y: w.y }) },
  };
  const model = createLoupeModel({ surface });
  const hud = createHud();
  const win = round();
  const controls = addLoupeControls({ hud, requestRedraw: () => {} }, win, model, true);
  const pin = hud.widgets().find((w) => w.id === 'w:pin')!;
  model.pinAt({ x: 400, y: 300 });
  controls.pointerAt({ x: 100, y: 100 });
  pin.onPointer(at('down', 400, 300));
  pin.onPointer(at('move', 500, 350));
  camera.pan = 50;
  pin.onPointer({ type: 'cancel', native: null });
  expect(model.aim).toEqual({ x: 350, y: 300 });
});

it.each(['follow', 'glass'] as const)('puts a canceled pin drag from %s back in that mode, aimed where it was', (aimMode) => {
  const surface: LoupeSurface = {
    lens: () => B, inLens: () => true, covers: () => false, sample: () => null, hidden: () => false, gone: () => false, changed: () => {},
  };
  const model = createLoupeModel({ surface, aimMode });
  model.aimAt({ x: 300, y: 250 });
  const aim = model.aim;
  const hud = createHud();
  const win = round();
  const modes: string[] = [];
  const controls = addLoupeControls({ hud, requestRedraw: () => {}, onAimModeChange: (m) => modes.push(m) }, win, model, true);
  const pin = hud.widgets().find((w) => w.id === 'w:pin')!;
  const dock = rimIn(win.bounds, true).dock;
  controls.pointerAt({ x: 100, y: 100 });
  pin.onPointer(at('down', dock.x, dock.y));
  pin.onPointer(at('move', 500, 350));
  expect(model.aimMode).toBe('pinned');
  pin.onPointer({ type: 'cancel', native: null });
  expect(model.aimMode).toBe(aimMode);
  expect(model.aim).toEqual(aim);
  expect(modes).toEqual(['pinned', aimMode]);
});

it('hides the controls once the pointer leaves the canvas', () => {
  const hud = createHud();
  const controls = addLensControls({
    hud, win: round(), round: true, stops: [1, 2, 4], requestRedraw: () => {},
    mode: () => 'vector', setMode: () => {}, factor: () => 2, setFactor: () => {},
    aimMode: () => 'follow', aim: () => ({ x: 0, y: 0 }), pinAt: () => {}, setAimMode: () => {}, keepAim: () => () => {},
  });
  const aim = lensAimInput(document.createElement('div'), {
    aimAt: () => {}, holds: () => false, pointerAt: controls.pointerAt, leave: controls.leave,
  });
  controls.pointerAt({ x: 0, y: 0 });
  expect(hud.widgets().every((w) => !w.hidden)).toBe(true);
  aim.leave();
  expect(hud.widgets().every((w) => w.hidden)).toBe(true);
});
