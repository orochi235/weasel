import type { DrawCommand } from '@weasel-js/core/renderer';
import type { LoupeAimMode } from '@weasel-js/loupe';
import type { IconSpec } from '@weasel-js/icons';
import { createControlEdits, type Edit } from '@weasel-js/ui-input';
import type { HudDrawCtx, HudPointerEvent, Widget, WidgetBounds } from '../widget';
import type { WindowWidget } from '../widgets/window/window';
import { iconDeps, type GlyphSource } from '../glyph';
import { lensTone } from './lensTone';
import { PIN_ICON_PX, PIN_TARGET_R, pinDock, pinLeader, pinNeedle } from './pinDraw';
import { PIN_DOCK_REACH, type Rim } from './rimTracks';

type Point = { x: number; y: number };

/** Where a lens is aimed, as a drag of its pin moves it: `put` aims it there. */
interface Aim {
  mode: LoupeAimMode;
  put(): void;
}

// Two pins are never one aim: the camera may have moved what is under the pointer since the last was put there.
const sameAim = (a: Aim, b: Aim): boolean => a.mode === b.mode && a.mode !== 'pinned';

/** Px a press travels before it is a drag rather than a click. */
const SLOP = 3;

/** What the pin reads of its lens, and tells it. */
export interface PinHandleHost {
  win: WindowWidget;
  /** Where the lens's controls stand now; the same object until that changes. */
  rim(): Rim;
  /** Whether the controls are up; hidden, the pin draws nothing at rest and takes no press. */
  shown(): boolean;
  aimMode(): LoupeAimMode;
  /** Where the lens is aimed: its pin's target, while pinned. */
  aim(): Point;
  pinAt(p: Point): void;
  setAimMode(mode: LoupeAimMode): void;
  /** Puts the aim back as it is now, when called: in its mode and, pinned, on the content it is pinned to, wherever
   *  the camera moves that. */
  keepAim(): () => void;
  icons?: GlyphSource;
  /** The pin's icon; without one (or `icons`) a plain needle is drawn. */
  pinIcon?: IconSpec;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const union = (a: WidgetBounds, p: Point, r: number): WidgetBounds => {
  const x = Math.min(a.x, p.x - r), y = Math.min(a.y, p.y - r);
  return { x, y, width: Math.max(a.x + a.width, p.x + r) - x, height: Math.max(a.y + a.height, p.y + r) - y };
};

/**
 * A pin docked on a lens's ring. Dragged onto the canvas, it pins the lens's aim where it is dropped, and returns to
 * its dock lit; while the ring shows, an open dashed circle marks the target, a dashed line running to it from the
 * pin. A click on the docked pin lets the aim follow again, or pins it where it is. The target circle drags too.
 */
export function createPinHandle(id: string, host: PinHandleHost): Widget {
  const { win } = host;
  const dock = () => host.rim().dock;
  const pinned = () => host.aimMode() === 'pinned';
  const follow: Aim = { mode: 'follow', put: () => host.setAimMode('follow') };
  const pinnedAt = (p: Point): Aim => ({ mode: 'pinned', put: () => host.pinAt(p) });
  const callbacks = { onInput: (aim: Aim) => aim.put() };
  const edits = createControlEdits<Aim>({
    value: () => ({ mode: host.aimMode(), put: host.keepAim() }), callbacks: () => callbacks, refuses: () => false, redraw: () => {},
  });
  /** The press in hand: what it grabbed, where it began, how the lens was aimed then, its edit of that, and where it
   *  is dragged. */
  let press: { from: 'dock' | 'target'; start: Point; was: LoupeAimMode; edit: Edit<Aim>; at: Point | null } | null = null;
  const end = () => {
    const was = press;
    press = null;
    was?.edit.cancel();
  };
  let hovered = false;

  const grabbable = (p: Point): 'dock' | 'target' | null => {
    if (!host.shown() || win.hidden) return null;
    if (dist(p, dock()) <= PIN_DOCK_REACH) return 'dock';
    if (pinned() && dist(p, host.aim()) <= PIN_TARGET_R + 4) return 'target';
    return null;
  };
  /** Over the lens or its ring: a drop there takes the pin back. */
  const overLens = (p: Point) => host.rim().covers(p);

  const glyph = { ...(host.icons ? { icons: host.icons } : {}), ...(host.pinIcon ? { icon: host.pinIcon } : {}) };
  const dockOf = (ctx: HudDrawCtx, holds: boolean): DrawCommand[] =>
    pinDock(ctx.tokens, glyph, dock(), { on: pinned() || press?.from === 'dock', hovered, lit: pinned(), holds });

  return {
    id,
    get bounds() {
      let b = host.rim().bounds;
      if (pinned()) b = union(b, host.aim(), PIN_TARGET_R + 4);
      if (press?.at) b = union(b, press.at, PIN_ICON_PX + PIN_TARGET_R);
      return b;
    },
    // Up with the ring, and through a drag of its own wherever the pointer takes it.
    get hidden() { return win.hidden || win.disposed === true || (!host.shown() && press === null); },
    focusRing: false,
    dispose: end,
    deps: () => {
      const aim = host.aim();
      return [host.shown(), host.aimMode(), aim.x, aim.y, press?.from, press?.at?.x, press?.at?.y, hovered, host.rim(),
        ...iconDeps(host.icons, host.pinIcon)];
    },
    draw(ctx: HudDrawCtx): DrawCommand[] {
      if (press?.at) {
        // Carried: the needle rides the pointer, its target under the tip, and the dock waits empty.
        const ink = lensTone(ctx.tokens, '--wzl-fg');
        return [...dockOf(ctx, false), ...pinLeader(ctx.tokens, dock(), press.at), ...pinNeedle(glyph, press.at, ink)];
      }
      if (!host.shown()) return [];
      return [...(pinned() ? pinLeader(ctx.tokens, dock(), host.aim()) : []), ...dockOf(ctx, true)];
    },
    hitTest: (x, y) => press !== null || grabbable({ x, y }) !== null,
    cursorAt: (x, y) => (press?.at ? 'grabbing' : grabbable({ x, y }) ? 'grab' : 'default'),
    onPointer(evt: HudPointerEvent) {
      const p = 'x' in evt && Number.isFinite(evt.x) && Number.isFinite(evt.y) ? { x: evt.x, y: evt.y } : null;
      if (evt.type === 'hovermove') { hovered = p !== null && grabbable(p) === 'dock'; return; }
      if (evt.type === 'hoverleave') { hovered = false; return; }
      if (evt.type === 'down') {
        if (!p) return;
        end();
        const from = grabbable(p);
        const edit = from && edits.begin(undefined, { same: sameAim });
        press = from && edit ? { from, start: p, was: host.aimMode(), edit, at: null } : null;
        return;
      }
      if (!press) return;
      if (evt.type === 'move' && p) {
        if (!press.at && dist(p, press.start) < SLOP) return;
        press.at = p;
        if (!overLens(p)) press.edit.input(pinnedAt(p));
        return;
      }
      if (evt.type !== 'up' && evt.type !== 'cancel') return;
      const { from, was, edit, at } = press;
      if (evt.type === 'cancel' || !p) { end(); return; }
      press = null;
      if (at) edit.commit(overLens(p) ? follow : pinnedAt(p));
      // A click: the docked pin toggles; the target stays where it is.
      else if (from === 'target') edit.cancel();
      else if (was === 'pinned') edit.commit(follow);
      else edit.commit({ mode: 'pinned', put: () => host.setAimMode('pinned') });
    },
  };
}
