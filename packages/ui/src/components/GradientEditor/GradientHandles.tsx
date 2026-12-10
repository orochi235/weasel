import { useLayoutEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { type GradientPaint } from '@weasel-js/paint';
import { DragPoint, Guide, HandleOverlay, useOverlayEdit, type EditPhase, type OverlayPoint as Point } from './handleOverlay';
import s from './handleOverlay.module.css';
import { useTints } from '@weasel-js/theme/react';
import { handleHalf } from '../../handles';
import { ownHold } from '../Disabled/controlHold';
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
  /** Overlay size in CSS pixels. */
  width: number;
  height: number;
  className?: string;
}

/**
 * Direct-manipulation handles for a gradient's geometry, drawn as an SVG
 * overlay above a canvas: endpoints for linear, center and radius for
 * radial, center and angle arm for conic. The conic arm is a fixed length on
 * screen, since a conic gradient has none of its own.
 *
 * Positioning is entirely the consumer's `toScreen` / `toLocal`, so the same
 * handles serve a node-local gradient, a world-space one, and a plain
 * unzoomed preview.
 *
 * The overlay ignores pointer events except on the handles themselves, so
 * it can sit over live canvas content without swallowing tool input.
 */
export function GradientHandles(props: GradientHandlesProps): ReactElement {
  const { toScreen, toLocal, width, height, className } = props;
  const { shown: value, emit, session } = useOverlayEdit(props.value, props);
  // A new kind gives each handle another meaning: a drag begun on the old one ends, keeping the new value.
  const kind = useRef(value.kind);
  useLayoutEffect(() => {
    if (kind.current === value.kind) return;
    kind.current = value.kind;
    session.abandon();
  });
  const handleRadius = handleHalf('--wzl-handle-size-lg', useTints().resolved);

  return (
    <HandleOverlay width={width} height={height} className={className} session={session} hold={ownHold(props)}>
      {renderForKind(value, toScreen, toLocal, emit, handleRadius)}
    </HandleOverlay>
  );
}

function renderForKind(
  value: GradientPaint,
  toScreen: (p: Point) => Point,
  toLocal: (p: Point) => Point,
  emit: (next: GradientPaint, phase: EditPhase) => void,
  handleRadius: number,
): ReactNode {
  if (value.kind === 'linear-gradient') {
    const from = toScreen(value.from);
    const to = toScreen(value.to);
    // A zero-length gradient has no direction, so an endpoint stays a pixel off the other, as the radius does: a pixel
    // measured the way the point lies from the fixed end, since a transform can stretch one screen axis over another.
    const away = (p: Point, fixed: Point, at: Point, other: Point): Point => {
      const toward = unit(at, distance(p, at) > 0 ? p : toScreen(other));
      return apart(toLocal(p), fixed, onePixel(at, toward, toLocal), unit(fixed, other));
    };
    return (
      <>
        <Guide x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
        <DragPoint
          radius={handleRadius}
          at={from}
          label="Gradient start"
          onDrag={(p, phase) => emit({ ...value, from: away(p, value.to, to, value.from) }, phase)}
        />
        <DragPoint
          radius={handleRadius}
          at={to}
          label="Gradient end"
          onDrag={(p, phase) => emit({ ...value, to: away(p, value.from, from, value.to) }, phase)}
        />
      </>
    );
  }

  if (value.kind === 'radial-gradient') {
    const center = toScreen(value.center);
    const edge = toScreen({ x: value.center.x + value.radius, y: value.center.y });
    // One pixel along the radius arm, which lies along the gradient's +x wherever that falls on screen.
    const floor = onePixel(center, unit(center, toScreen({ x: value.center.x + 1, y: value.center.y })), toLocal);
    return (
      <>
        <path className={s.guide} d={circlePath(value.center, value.radius, toScreen)} />
        <DragPoint
          radius={handleRadius}
          at={center}
          label="Gradient center"
          onDrag={(p, phase) => emit({ ...value, center: toLocal(p) }, phase)}
        />
        <DragPoint
          radius={handleRadius}
          at={edge}
          label="Gradient radius"
          axis={unit(center, edge)}
          onDrag={(p, phase) => {
            // The handle sits on the circle's +x side: a point past the center on the other side is a radius under
            // the floor, not the distance to it.
            const local = toLocal(p);
            const radius = local.x > value.center.x ? distance(local, value.center) : 0;
            emit({ ...value, radius: Math.max(floor, radius) }, phase);
          }}
        />
      </>
    );
  }

  const center = toScreen(value.center);
  const along = unit(center, toScreen({ x: value.center.x + Math.cos(value.angle), y: value.center.y + Math.sin(value.angle) }));
  const tip = { x: center.x + along.x * CONIC_ARM, y: center.y + along.y * CONIC_ARM };
  const turn = toScreen({ x: value.center.x - Math.sin(value.angle), y: value.center.y + Math.cos(value.angle) });
  return (
    <>
      <Guide x1={center.x} y1={center.y} x2={tip.x} y2={tip.y} />
      <DragPoint
        radius={handleRadius}
        at={center}
        label="Gradient center"
        onDrag={(p, phase) => emit({ ...value, center: toLocal(p) }, phase)}
      />
      <DragPoint
        radius={handleRadius}
        at={tip}
        label="Gradient angle"
        axis={unit(center, turn)}
        onDrag={(p, phase) => {
          const local = toLocal(p);
          // On the center the arm points nowhere, so the angle stays as it was.
          const angle = distance(local, value.center) > 0 ? Math.atan2(local.y - value.center.y, local.x - value.center.x) : value.angle;
          emit({ ...value, angle }, phase);
        }}
      />
    </>
  );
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
