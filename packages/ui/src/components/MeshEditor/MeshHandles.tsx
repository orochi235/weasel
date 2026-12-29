import { useState, type ReactElement } from 'react';
import type { Paint } from '@weasel-js/paint';
import {
  isValidPatch, meshGuides, meshHandlePoints, meshHandles, moveMeshHandle, patchPoints,
  type MeshGradientPaint, type MeshHandle, type MeshPoint,
} from '@weasel-js/renderer/mesh';
import type { EditPart } from '@weasel-js/ui-input';
import { asPaint } from '@weasel-js/paint-kinds';
import { useTints } from '@weasel-js/theme/react';
import { useControlEdits } from '../../useControlEdits';
import { handleHalf } from '../../handles';
import { ownHold, useControlHold } from '../Disabled/controlHold';
import type { HoldProps } from '../Disabled';
import {
  DragPoint,
  Edge,
  Guide,
  HandleOverlay,
  useOverlayDrags,
  type OverlayPoint as Point,
} from '../GradientEditor/handleOverlay';
import '@weasel-js/paint-kinds/mesh';

/** Props for {@link MeshHandles}. `onInput`, `onChange` and `onCancel` are the kit's edit protocol
 *  (`docs/conventions.md`, "Edit callbacks"): a drag or an arrow-key step is one edit, and Escape cancels a drag. */
export interface MeshHandlesProps extends HoldProps {
  /** The mesh whose points these handles move, in the space `toScreen`
   *  maps from. A `units: 'bounds'` mesh is resolved first with
   *  `paintToLocalUnits(fill, box)`, and edits converted back with
   *  `paintToBoundsUnits(next, box)`. */
  value: MeshGradientPaint;
  /** Mesh space → overlay pixels. */
  toScreen: (p: Point) => Point;
  /** Overlay pixels → mesh space. Must invert `toScreen`. */
  toLocal: (p: Point) => Point;
  /** Emitted as a `Paint`, which is what every paint control passes around. */
  onInput?: (next: Paint) => void;
  onChange: (next: Paint) => void;
  onCancel?: () => void;
  /** Draw the supplied value during a drag when the host owns its preview. */
  controlledPreview?: boolean;
  /** Overlay size in CSS pixels. */
  width: number;
  height: number;
  className?: string;
}

/**
 * Direct-manipulation handles for a mesh gradient's geometry, drawn as an
 * SVG overlay: every patch corner, the two controls of each edge, and a
 * tensor patch's interior points, over the patch outlines they shape.
 *
 * Dragging a corner carries its controls with it. Points two patches share
 * are one handle, so a drag moves the seam instead of tearing it.
 *
 * The overlay ignores pointer events except on the handles themselves.
 */
export function MeshHandles(props: MeshHandlesProps): ReactElement {
  const { toScreen, toLocal, width, height, className } = props;
  const hold = useControlHold(ownHold(props), { readonlyRole: false });
  const { onInput, onChange, onCancel } = hold.callbacks(props);
  const { shown, edits } = useControlEdits<MeshGradientPaint>(props.value, {
    onInput: onInput && ((next) => onInput(asPaint(next))),
    onChange: (next) => onChange(asPaint(next)),
    onCancel,
  }, { refuses: hold.refuses });
  const value = props.controlledPreview ? props.value : shown;
  const drags = useOverlayDrags();
  const { edges, arms } = meshGuides(value);
  // Which points are one handle is settled when a drag starts, so a point carried onto another keeps its own
  // handle, and its focus and pointer, until the drag ends.
  const [frozen, setFrozen] = useState<readonly MeshHandle[]>([]);
  const groups = edits.active && frozen.length > 0 ? frozen : meshHandles(value);
  const handles = groups.flatMap((h) => {
    const at = pointOf(value, h.refs[0]);
    return at ? [{ ...h, at }] : [];
  });
  const { resolved } = useTints();

  // Corners last, so where a control collapses onto its corner the corner
  // is the one on top.
  const ordered = [
    ...handles.filter((h) => h.kind !== 'corner'),
    ...handles.filter((h) => h.kind === 'corner'),
  ];

  return (
    <HandleOverlay width={width} height={height} className={className} hold={hold} drags={drags}>
      {edges.map((edge, i) => (
        // Guides have no identity beyond their place in the walk.
        <Edge key={`e${i}`} points={[toScreen(edge[0]), toScreen(edge[1]), toScreen(edge[2]), toScreen(edge[3])]} />
      ))}
      {arms.map(([from, to], i) => {
        const a = toScreen(from);
        const b = toScreen(to);
        return <Guide key={`a${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
      })}
      {ordered.map((handle) => (
        <DragPoint
          key={handle.id}
          at={toScreen(handle.at)}
          label={labelOf(handle)}
          radius={handleHalf(handle.kind === 'corner' ? '--wzl-handle-size-lg' : '--wzl-handle-size', resolved)}
          variant={handle.kind === 'corner' ? 'handle' : 'control'}
          {...handleEdit(value, handle, toLocal, toScreen)}
          edits={edits}
          onStart={() => setFrozen(groups)}
          onEnd={() => setFrozen([])}
        />
      ))}
    </HandleOverlay>
  );
}

/** What dragging `handle` edits: every point it moves, its own copies and the ones a corner carries. */
function handleEdit(
  value: MeshGradientPaint, handle: MeshHandle, toLocal: (p: Point) => Point, toScreen: (p: Point) => Point,
): {
  part: EditPart<MeshGradientPaint, readonly MeshPoint[]>;
  place: (p: Point, from: readonly MeshPoint[]) => readonly MeshPoint[];
} {
  const refs = meshHandlePoints(value, handle);
  let topology: readonly number[] | undefined;
  const read = (mesh: MeshGradientPaint): readonly MeshPoint[] | undefined => {
    const counts = topology ??= value.patches.map((patch) => patch.points.length);
    if (mesh.patches.length !== counts.length ||
        mesh.patches.some((patch, i) => patch.points.length !== counts[i])) return undefined;
    const points = refs.flatMap((ref) => pointOf(mesh, ref) ?? []);
    return points.length === refs.length ? points : undefined;
  };
  const write = (mesh: MeshGradientPaint, points: readonly MeshPoint[]): MeshGradientPaint => ({
    ...mesh,
    patches: mesh.patches.map((patch, p) => (refs.some((ref) => ref.patch === p) && isValidPatch(patch) ? {
      ...patch,
      points: patchPoints(patch.points.map((point, i) => points[refs.findIndex((ref) => ref.patch === p && ref.index === i)] ?? point)),
    } : patch)),
  });
  // Moved from where the edit began, not from the last preview, so the points a corner carries gather no rounding error.
  const place = (p: Point, from: readonly MeshPoint[]): readonly MeshPoint[] => {
    const start = toScreen(from[0]);
    if (p.x === start.x && p.y === start.y) return from;
    return read(moveMeshHandle(write(value, from), handle, toLocal(p))) ?? from;
  };
  return { part: { read, write }, place };
}

function pointOf(mesh: MeshGradientPaint, ref: MeshHandle['refs'][number] | undefined): Point | undefined {
  return ref && mesh.patches[ref.patch]?.points[ref.index];
}

/** Numbered in the patch's own walk, matching `MeshEditor`'s corner fields. */
function labelOf(handle: MeshHandle): string {
  const { patch, index } = handle.refs[0];
  const prefix = `Patch ${patch + 1}`;
  if (handle.kind === 'corner') return `${prefix} corner ${index / 3 + 1}`;
  if (handle.kind === 'interior') return `${prefix} interior ${index - 11}`;
  return `${prefix} edge ${Math.floor(index / 3) + 1} control ${index % 3}`;
}
