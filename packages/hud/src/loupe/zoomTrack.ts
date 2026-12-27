import type { DrawCommand } from '@weasel-js/core/renderer';
import { ellipsePath, polylineFromPoints, type TrackShape } from '@weasel-js/geom';
import { nearestStopIndex } from '@weasel-js/loupe';
import { solidFill } from '@weasel-js/paint';
import { createControlEdits, type Edit } from '@weasel-js/ui-input';
import type { HudDrawCtx, HudPointerEvent, Widget } from '../widget';
import type { WindowWidget } from '../widgets/window/window';
import { lensTone } from './lensTone';
import { BAND, LABEL_GAP, type Rim } from './rimTracks';
import { textAt, textAtWidth, type AlongText } from './textAlong';

const THUMB_R = 6;
/** The track is this share of the thumb's width. */
const TRACK_W = THUMB_R * 2 * 0.6;
const SAMPLES = 48;
const LABEL_PX = 13;
/** Oswald draws `×` at 0.7 the height of its `+`; this brings it level. */
const TIMES_SCALE = 1.4;

/** Px left clear between two stop labels. */
const LABEL_CLEAR = 2;

/** Which of the stops' labels, `widths` px wide and set `apart` px from one to the next, are drawn: `at`, the current
 *  stop's, and every so many either way, as close as they go without touching. */
function labelsShown(widths: readonly number[], apart: number, at: number): (i: number) => boolean {
  let step = 1;
  const fits = () => widths.every((w, i) => (i - at) % step !== 0 || i + step >= widths.length
    || (w + widths[i + step]!) / 2 + LABEL_CLEAR <= apart * step);
  while (step < widths.length && !fits()) step++;
  return (i) => (i - at) % step === 0;
}

/** What the zoom reads of its lens, and tells it. */
export interface ZoomTrackHost {
  win: WindowWidget;
  /** Where the lens's controls stand now; the same object until that changes. */
  rim(): Rim;
  /** Whether the controls are up; hidden, they draw nothing and take no press. */
  shown(): boolean;
  /** The factors it stops at, ascending, spaced evenly along it. */
  stops: readonly number[];
  factor(): number;
  setFactor(factor: number): void;
}

/** A slider on the ring outside a lens that stops at `stops`: a press or drag on its band sets the lens's factor to
 *  the stop nearest the pointer. */
export function createZoomTrack(id: string, host: ZoomTrackHost): Widget {
  const { win, stops } = host;
  const track = (): TrackShape => host.rim().track('zoom');
  const fractionOf = (i: number): number => (stops.length > 1 ? i / (stops.length - 1) : 0);
  const stopAt = (x: number, y: number): number => {
    const near = track().nearest({ x, y });
    return near.distance <= BAND / 2 ? Math.round(near.f * (stops.length - 1)) : -1;
  };
  /** The stop a factor is drawn on. */
  const drawnAt = (factor: number): number => stops[nearestStopIndex(stops, factor)]!;
  const callbacks = { onInput: host.setFactor };
  const edits = createControlEdits<number>({
    value: host.factor, callbacks: () => callbacks, refuses: () => false, redraw: () => {},
  });
  /** The press in hand: its edit of the factor, and where the thumb was last put. */
  let press: { edit: Edit<number>; at: { x: number; y: number } } | null = null;
  const end = () => {
    const active = press;
    press = null;
    active?.edit.cancel();
  };
  /** Puts the thumb at the stop nearest (`x`, `y`). At the one it is drawn on, a factor between stops stays as it is. */
  const dragTo = ({ edit, at }: NonNullable<typeof press>, x: number, y: number) => {
    at.x = x;
    at.y = y;
    const next = stops[Math.round(track().nearest(at).f * (stops.length - 1))]!;
    if (next !== drawnAt(edit.now())) edit.input(next);
  };

  return {
    id,
    get bounds() { return host.rim().bounds; },
    // Up with the ring, and through a drag of its own wherever the pointer takes it.
    get hidden() { return win.hidden || win.disposed === true || stops.length < 2 || (!host.shown() && press === null); },
    focusRing: false,
    dispose: end,
    deps: () => [host.shown(), host.factor(), press !== null, host.rim()],
    draw(ctx: HudDrawCtx): DrawCommand[] {
      const t = ctx.tokens;
      const shape = track();
      const stroke = (color: string, width: number) => ({ paint: { kind: 'solid' as const, color }, width });
      const line = polylineFromPoints(Array.from({ length: SAMPLES + 1 }, (_, i) => shape.at(i / SAMPLES).point));
      // Everything here stands on whatever the canvas shows, so each mark is edged in the surface color.
      const halo = lensTone(t, '--wzl-surface');
      const out: DrawCommand[] = [
        { kind: 'path', path: line, stroke: { ...stroke(halo, TRACK_W + 2), cap: 'round' } },
        { kind: 'path', path: line, stroke: { ...stroke(lensTone(t, '--wzl-fg-muted'), TRACK_W), cap: 'round' } },
      ];
      const at = nearestStopIndex(stops, host.factor());
      const labels = host.rim().track('zoom', LABEL_GAP);
      const texts = stops.map((stop, i): AlongText => ({
        text: [{ text: `${stop}` }, { text: '×', scale: TIMES_SCALE }], fontFamily: ctx.defaultFont, fontSize: LABEL_PX,
        color: lensTone(t, i === at ? '--wzl-fg' : '--wzl-fg-muted'), halo,
      }));
      const labeled = labelsShown(texts.map(textAtWidth), labels.length / (stops.length - 1), at);
      stops.forEach((_, i) => {
        const s = shape.at(fractionOf(i));
        const dot = { x: s.point.x - 2, y: s.point.y - 2, width: 4, height: 4 };
        out.push({ kind: 'path', path: ellipsePath(dot), fill: solidFill(lensTone(t, '--wzl-fg-muted')), stroke: stroke(halo, 1) });
        if (labeled(i)) out.push(...textAt(labels, fractionOf(i), texts[i]!));
      });
      const thumb = shape.at(fractionOf(at)).point;
      const knob = { x: thumb.x - THUMB_R, y: thumb.y - THUMB_R, width: THUMB_R * 2, height: THUMB_R * 2 };
      out.push({
        kind: 'path', path: ellipsePath(knob), fill: solidFill(lensTone(t, '--wzl-accent')),
        stroke: stroke(lensTone(t, '--wzl-surface-raised'), 2),
      });
      return out;
    },
    hitTest: (x, y) => host.shown() && !win.hidden && stopAt(x, y) >= 0,
    cursorAt: (x, y) => (stopAt(x, y) >= 0 ? 'pointer' : 'default'),
    onPointer(evt: HudPointerEvent) {
      if (evt.type === 'cancel') { end(); return; }
      if (evt.type !== 'down' && evt.type !== 'move' && evt.type !== 'up') return;
      const { x, y } = evt;
      const placed = Number.isFinite(x) && Number.isFinite(y);
      if (evt.type === 'down') {
        if (!placed) return;
        end();
        const edit = edits.begin(undefined, { drawn: drawnAt(host.factor()) });
        press = edit && { edit, at: { x, y } };
        if (press) dragTo(press, x, y);
        return;
      }
      const active = press;
      if (!active) return;
      if (placed && (x !== active.at.x || y !== active.at.y)) dragTo(active, x, y);
      if (evt.type !== 'up' || press !== active) return;
      press = null;
      active.edit.commit();
    },
  };
}
