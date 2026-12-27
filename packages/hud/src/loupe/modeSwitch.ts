import type { DrawCommand } from '@weasel-js/core/renderer';
import type { LoupeMode } from '@weasel-js/loupe';
import { solidFill } from '@weasel-js/paint';
import type { HudDrawCtx, HudPointerEvent, Widget } from '../widget';
import type { WindowWidget } from '../widgets/window/window';
import { lensTone } from './lensTone';
import { iconCommands, iconDeps, type GlyphSource } from '../glyph';
import type { IconSpec } from '@weasel-js/icons';
import { BAND, bandPath, type Rim } from './rimTracks';
import { alongTextWidth, runAlong, textAlong } from './textAlong';
import { mat3 } from '@weasel-js/geom';

const SEGMENTS: readonly { mode: LoupeMode; label: string }[] = [
  { mode: 'vector', label: 'Vector' },
  { mode: 'pixel', label: 'Pixel' },
];
/** Fraction of the track left empty at each end of a segment, so the two read apart. */
const PAD = 0.015;
const SHARE = 1 / SEGMENTS.length;
const segmentLimits = (i: number) => ({ from: SHARE * i + PAD, to: SHARE * (i + 1) - PAD });
const LABEL_PX = 14;
const ICON_PX = 14;
/** Px between a segment's icon and its caption. */
const ICON_GAP = 3;

/** What the switch reads of its lens, and tells it. */
export interface ModeSwitchHost {
  win: WindowWidget;
  /** Where the lens's controls stand now; the same object until that changes. */
  rim(): Rim;
  /** Whether the controls are up; hidden, they draw nothing and take no press. */
  shown(): boolean;
  mode(): LoupeMode;
  setMode(mode: LoupeMode): void;
  /** Where the icons in `modeIcons` are drawn from. */
  icons?: GlyphSource;
  /** An icon for each mode, set before its caption. */
  modeIcons?: Partial<Record<LoupeMode, IconSpec>>;
}

/** A Vector | Pixel switch on the ring outside a lens, beside its zoom. It follows the lens's window, hiding with
 *  it, and lights the lens's current mode; a click on the other segment switches to it. */
export function createModeSwitch(id: string, host: ModeSwitchHost): Widget {
  const { win } = host;
  const track = () => host.rim().track('mode');
  const segmentAt = (x: number, y: number): number => {
    const near = track().nearest({ x, y });
    if (near.distance > BAND / 2) return -1;
    const i = Math.floor(near.f / SHARE);
    const { from, to } = segmentLimits(i);
    return near.f >= from && near.f <= to ? i : -1;
  };
  let hovered = -1;
  let held = -1;

  return {
    id,
    get bounds() { return host.rim().bounds; },
    get hidden() { return !host.shown() || win.hidden || win.disposed === true; },
    focusRing: false,
    dispose() {},
    deps: () => [host.shown(), host.mode(), hovered, held, host.rim(),
      ...SEGMENTS.flatMap((s) => iconDeps(host.icons, host.modeIcons?.[s.mode]))],
    draw(ctx: HudDrawCtx): DrawCommand[] {
      const t = ctx.tokens;
      const shape = track();
      return SEGMENTS.flatMap((s, i): DrawCommand[] => {
        const on = host.mode() === s.mode;
        const fill = held === i || on ? '--wzl-surface-pressed' : hovered === i ? '--wzl-surface-hover' : '--wzl-surface-raised';
        const { from, to } = segmentLimits(i);
        const mid = (from + to) / 2;
        const color = lensTone(t, on ? '--wzl-accent-fg' : '--wzl-fg');
        const available = shape.length * (to - from);
        const spec = host.icons && ICON_PX <= available ? host.modeIcons?.[s.mode] : undefined;
        const widthOf = (label: string) => alongTextWidth(label, LABEL_PX, ctx.defaultFont);
        const reserve = spec ? ICON_PX + ICON_GAP : 0;
        const caption = [s.label, s.label.slice(0, 1)].find((label) => widthOf(label) + reserve <= available) ?? '';
        const lead = caption ? reserve : spec ? ICON_PX : 0;
        const text = { text: caption, fontFamily: ctx.defaultFont, fontSize: LABEL_PX, color, lead };
        const out: DrawCommand[] = [{
          kind: 'path', path: bandPath(shape, from, to),
          fill: solidFill(lensTone(t, fill)),
          stroke: { paint: { kind: 'solid', color: lensTone(t, '--wzl-border') }, width: 1 },
        }];
        if (spec) {
          // The icon leads the caption along the arc, turned to the track's heading where it stands.
          const run = runAlong(shape, mid, lead + widthOf(caption));
          const { point, tangent } = shape.at(run.at(ICON_PX / 2));
          const turn = Math.atan2(tangent.y, tangent.x) + (run.flip ? Math.PI : 0);
          const cos = Math.cos(turn), sin = Math.sin(turn);
          out.push({
            kind: 'group', transform: mat3.fromAffine([cos, sin, -sin, cos, point.x, point.y]),
            children: iconCommands(host.icons!, spec, { x: -ICON_PX / 2, y: -ICON_PX / 2, size: ICON_PX, color }),
          });
        }
        out.push(...textAlong(shape, mid, text));
        return out;
      });
    },
    hitTest: (x, y) => host.shown() && !win.hidden && segmentAt(x, y) >= 0,
    cursorAt: (x, y) => (segmentAt(x, y) >= 0 ? 'pointer' : 'default'),
    onPointer(evt: HudPointerEvent) {
      const at = 'x' in evt && Number.isFinite(evt.x) && Number.isFinite(evt.y) ? segmentAt(evt.x, evt.y) : -1;
      if (evt.type === 'hovermove') hovered = at;
      else if (evt.type === 'hoverleave') hovered = -1;
      else if (evt.type === 'down') held = at;
      else if (evt.type === 'up') {
        if (held >= 0 && held === at) host.setMode(SEGMENTS[at]!.mode);
        held = -1;
      } else if (evt.type === 'cancel') held = -1;
    },
  };
}
