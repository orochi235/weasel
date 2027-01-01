import type { ReactElement, ReactNode } from 'react';
import { invert, transformPoint, type Affine } from '@weasel-js/geom';
import { type GradientPaint } from '@weasel-js/paint';
import type { ControlEdits, EditPart } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import { DragPoint, Guide, HandleOverlay, useOverlayDrags, type OverlayPoint as Point } from './handleOverlay';
import s from './handleOverlay.module.css';
import { useTints } from '@weasel-js/theme/react';
import { handleHalf } from '../../handles';
import { ownHold, useControlHold } from '../Disabled/controlHold';
import type { HoldProps } from '../Disabled';

/**
 * Props for {@link GradientHandles}. `onInput`, `onChange` and `onCancel` are the kit's edit protocol
 * (`docs/conventions.md`, "Edit callbacks"): a drag or an arrow-key step is one edit, and Escape cancels a drag.
 */
export interface GradientHandlesProps extends HoldProps {
  /**
   * The gradient whose geometry these handles move, in a **resolved,
   * isotropic** frame — one where `radius` is a length in the same units as
   * `center.x` and a right angle is a right angle.
   *
   * A `units: 'bounds'` gradient is not such a frame: `x` and `y` are
   * fractions of two different lengths, so a circle there is an ellipse on
   * screen and polar math silently mixes scales. Resolve it first with
   * `paintToLocalUnits(fill, box)` and convert edits back with
   * `paintToBoundsUnits(next, box)`.
   */
  value: GradientPaint;
  /**
   * Gradient space → overlay pixels. For a `units: 'local'` gradient this
   * is the node's local-to-screen transform; for `'world'`, the view.
   */
  toScreen: (p: Point) => Point;
  /** Overlay pixels → gradient space. Must invert `toScreen`. */
  toLocal: (p: Point) => Point;
  onInput?: (next: GradientPaint) => void;
  onChange: (next: GradientPaint) => void;
  onCancel?: () => void;
  /** Draw the supplied value during a drag when the host owns its preview. */
  controlledPreview?: boolean;
  /** Overlay size in CSS pixels. */
  width: number;
  height: number;
  className?: string;
}

/**
 * Direct-manipulation handles for a gradient's geometry, drawn as an SVG
 * overlay above a canvas: endpoints for linear, center and radius for
 * radial, center and angle arm for conic, the last two as its `transform` shapes them. The conic arm is a fixed length on
 * screen, since a conic gradient has none of its own.
 *
 * Positioning is entirely the consumer's `toScreen` / `toLocal`, so the same
 * handles serve a node-local gradient, a world-space one, and a plain
 * unzoomed preview. Give the overlay a key per target when reusing it for different paints.
 *
 * The overlay ignores pointer events except on the handles themselves, so
 * it can sit over live canvas content without swallowing tool input.
 */
export function GradientHandles(props: GradientHandlesProps): ReactElement {
  const { toScreen, toLocal, width, height, className } = props;
  const hold = useControlHold(ownHold(props), { readonlyRole: false });
  const { shown, edits } = useControlEdits<GradientPaint>(props.value, hold.callbacks(props), { refuses: hold.refuses });
  const value = props.controlledPreview ? props.value : shown;
  const drags = useOverlayDrags();
  const handleRadius = handleHalf('--wzl-handle-size-lg', useTints().resolved);

  return (
    <HandleOverlay width={width} height={height} className={className} hold={hold} drags={drags}>
      {renderForKind(value, toScreen, toLocal, edits, handleRadius)}
    </HandleOverlay>
  );
}

type OfKind<K extends GradientPaint['kind']> = Extract<GradientPaint, { kind: K }>;

/** `field` of a gradient of one kind. It goes with the kind: another kind gives its handles other meanings. */
function fieldOf<K extends GradientPaint['kind'], F extends keyof OfKind<K>>(
  kind: K, field: F,
): EditPart<GradientPaint, OfKind<K>[F]> {
  return {
    read: (whole) => (whole.kind === kind ? (whole as OfKind<K>)[field] : undefined),
    write: (whole, part) => ({ ...whole, [field]: part }),
  };
}

const LINEAR_FROM = fieldOf('linear-gradient', 'from');
const LINEAR_TO = fieldOf('linear-gradient', 'to');
const RADIAL_CENTER = fieldOf('radial-gradient', 'center');
const RADIAL_RADIUS = fieldOf('radial-gradient', 'radius');
const CONIC_CENTER = fieldOf('conic-gradient', 'center');
const CONIC_ANGLE = fieldOf('conic-gradient', 'angle');

function renderForKind(
  value: GradientPaint,
  toScreen: (p: Point) => Point,
  toLocal: (p: Point) => Point,
  edits: ControlEdits<GradientPaint>,
  handleRadius: number,
): ReactNode {
  if (value.kind === 'linear-gradient') {
    const from = toScreen(value.from);
    const to = toScreen(value.to);
    const placePoint = (p: Point, original: Point, fixed: Point): Point =>
      preserveAt(p, original, toScreen(original), () => separateEndpoint(p, fixed, original, toScreen, toLocal),
        distance(toScreen(original), toScreen(fixed)) >= 1);
    return (
      <>
        <Guide x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
        <DragPoint
          radius={handleRadius}
          at={from}
          label="Gradient start"
          edits={edits}
          part={LINEAR_FROM}
          place={(p, original) => placePoint(p, original, value.to)}
        />
        <DragPoint
          radius={handleRadius}
          at={to}
          label="Gradient end"
          edits={edits}
          part={LINEAR_TO}
          place={(p, original) => placePoint(p, original, value.from)}
        />
      </>
    );
  }

  const { shapeToScreen, shapeToLocal } = shapeProjection(value, toScreen, toLocal);
  if (value.kind === 'radial-gradient') {
    const center = toScreen(value.center);
    const edge = shapeToScreen({ x: value.center.x + value.radius, y: value.center.y });
    // One pixel along the radius arm, which lies along the gradient's +x wherever that falls on screen.
    const axis = unit(center, shapeToScreen({ x: value.center.x + 1, y: value.center.y }));
    const floor = onePixel(center, axis, shapeToLocal);
    return (
      <>
        <path className={s.guide} d={circlePath(value.center, value.radius, shapeToScreen)} />
        <DragPoint
          radius={handleRadius}
          at={center}
          label="Gradient center"
          edits={edits}
          part={RADIAL_CENTER}
          place={(p, from) => preserveAt(p, from, toScreen(from), () => toLocal(p))}
        />
        <DragPoint
          radius={handleRadius}
          at={edge}
          label="Gradient radius"
          axis={axis}
          edits={edits}
          part={RADIAL_RADIUS}
          place={(p, from) => preserveAt(p, from, shapeToScreen({ x: value.center.x + from, y: value.center.y }),
            () => Math.max(floor, shapeToLocal(p).x - value.center.x), from >= floor)}
        />
      </>
    );
  }

  const center = toScreen(value.center);
  const tipAt = (angle: number): Point => {
    const along = unit(center, shapeToScreen({ x: value.center.x + Math.cos(angle), y: value.center.y + Math.sin(angle) }));
    return { x: center.x + along.x * CONIC_ARM, y: center.y + along.y * CONIC_ARM };
  };
  const tip = tipAt(value.angle);
  const turn = shapeToScreen({ x: value.center.x - Math.sin(value.angle), y: value.center.y + Math.cos(value.angle) });
  return (
    <>
      <Guide x1={center.x} y1={center.y} x2={tip.x} y2={tip.y} />
      <DragPoint
        radius={handleRadius}
        at={center}
        label="Gradient center"
        edits={edits}
        part={CONIC_CENTER}
        place={(p, from) => preserveAt(p, from, toScreen(from), () => toLocal(p))}
      />
      <DragPoint
        radius={handleRadius}
        at={tip}
        label="Gradient angle"
        axis={unit(center, turn)}
        edits={edits}
        part={CONIC_ANGLE}
        place={(p, from, last) => preserveAt(
          p, angleOnTurn(from, last), tipAt(from), () => angleAt(shapeToLocal(p), value.center, last),
        )}
      />
    </>
  );
}

/** The projections of the space `value`'s radius and angle are in, before its `transform`. One with no inverse draws no
 *  gradient to show the shape of, so its handles show the circle it is made from. */
function shapeProjection(
  value: Exclude<GradientPaint, { kind: 'linear-gradient' }>, toScreen: (p: Point) => Point, toLocal: (p: Point) => Point,
): { shapeToScreen: (p: Point) => Point; shapeToLocal: (p: Point) => Point } {
  const { center: { x, y }, transform: t } = value;
  const to: Affine | undefined = t && [t[0], t[1], t[2], t[3], x - t[0] * x - t[2] * y, y - t[1] * x - t[3] * y];
  const back = to && invert(to);
  if (!to || !back) return { shapeToScreen: toScreen, shapeToLocal: toLocal };
  const through = (m: Affine, p: Point): Point => {
    const [px, py] = transformPoint(m, p.x, p.y);
    return { x: px, y: py };
  };
  return { shapeToScreen: (p) => toScreen(through(to, p)), shapeToLocal: (p) => through(back, toLocal(p)) };
}

function preserveAt<P>(p: Point, from: P, projected: Point, place: () => P, valid = true): P {
  return valid && p.x === projected.x && p.y === projected.y ? from : place();
}

/** The angle on the turn nearest the last reading. The center has no direction and keeps the last reading. */
function angleAt(p: Point, center: Point, last: number): number {
  if (p.x === center.x && p.y === center.y) return last;
  return angleOnTurn(Math.atan2(p.y - center.y, p.x - center.x), last);
}

function angleOnTurn(angle: number, last: number): number {
  const turn = 2 * Math.PI;
  const turns = Math.round((last - angle) / turn);
  return turns === 0 ? angle : angle + turns * turn;
}

function separateEndpoint(
  p: Point, fixed: Point, original: Point, toScreen: (p: Point) => Point, toLocal: (p: Point) => Point,
): Point {
  const local = toLocal(p);
  const along = unit(fixed, distance(local, fixed) > 0 ? local : original);
  const step = { x: fixed.x + along.x, y: fixed.y + along.y };
  const pixels = distance(toScreen(fixed), toScreen(step));
  return apart(local, fixed, 1 / pixels, along);
}

/** The conic angle arm's length, in overlay pixels. */
const CONIC_ARM = 60;

/** Segments in the radius guide, which is the circle sampled through `toScreen`. */
const GUIDE_SEGMENTS = 64;

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** One overlay pixel from `at` along the unit direction `dir`, in gradient space, so a floor holds whatever the
 *  gradient's units are. */
function onePixel(at: Point, dir: Point, toLocal: (p: Point) => Point): number {
  return distance(toLocal({ x: at.x + dir.x, y: at.y + dir.y }), toLocal(at));
}

/** `p` kept at least `floor` from `fixed`: pushed out along the line from `fixed` through it, or along `dir` where they meet. */
function apart(p: Point, fixed: Point, floor: number, dir: Point): Point {
  const d = distance(p, fixed);
  if (d >= floor) return p;
  const along = d > 0 ? unit(fixed, p) : dir;
  return { x: fixed.x + along.x * floor, y: fixed.y + along.y * floor };
}

/** The unit direction from `a` to `b`, or +x where they meet. */
function unit(a: Point, b: Point): Point {
  const d = distance(a, b);
  return d > 0 ? { x: (b.x - a.x) / d, y: (b.y - a.y) / d } : { x: 1, y: 0 };
}

function circlePath(center: Point, radius: number, toScreen: (p: Point) => Point): string {
  let d = '';
  for (let i = 0; i < GUIDE_SEGMENTS; i++) {
    const a = (i / GUIDE_SEGMENTS) * 2 * Math.PI;
    const p = toScreen({ x: center.x + Math.cos(a) * radius, y: center.y + Math.sin(a) * radius });
    d += `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`;
  }
  return `${d}Z`;
}
