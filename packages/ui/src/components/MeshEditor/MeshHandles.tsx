import { useState, type ReactElement } from 'react';
import type { Paint } from '@weasel-js/paint';
import { meshGuides, meshHandles, moveMeshHandle, type MeshGradientPaint, type MeshHandle } from '@weasel-js/renderer/mesh';
import { asPaint } from '@weasel-js/paint-kinds';
import { useTints } from '@weasel-js/theme/react';
import { handleHalf } from '../../handles';
import { ownHold } from '../Disabled/controlHold';
import type { HoldProps } from '../Disabled';
import {
  DragPoint,
  Edge,
  Guide,
  HandleOverlay,
  useOverlayEdit,
  type EditPhase,
  type OverlayPoint as Point,
  type PointEdit,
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
  const { shown: value, emit: emitMesh, session } = useOverlayEdit<MeshGradientPaint>(props.value, {
    onInput: props.onInput && ((next) => props.onInput!(asPaint(next))),
    onChange: (next) => props.onChange(asPaint(next)),
    onCancel: props.onCancel,
  });
  const { edges, arms } = meshGuides(value);
  // Which points are one handle is settled when a gesture starts, so a point carried onto another keeps its own
  // handle, and its focus and pointer, until the gesture ends.
  const [frozen, setFrozen] = useState<readonly MeshHandle[] | null>(null);
  const groups = frozen ?? meshHandles(value);
  const handles = frozen ? frozen.map((h) => ({ ...h, at: pointOf(value, h.refs[0]) ?? h.at })) : groups;
  const { resolved } = useTints();

  const emit = (handle: MeshHandle, p: Point, phase: EditPhase): void => {
    // A point whose patch the value lost mid-drag has nothing to move: its gesture ends, keeping the new value.
    if (!handle.refs.every((ref) => pointOf(value, ref) !== undefined)) {
      session.abandon();
      setFrozen(null);
      return;
    }
    if (phase === 'input') setFrozen(groups);
    emitMesh(moveMeshHandle(value, handle, toLocal(p)), phase);
    // Another pointer's drag still under way keeps the handles as they were settled.
    if (phase === 'commit' && !session.active()) setFrozen(null);
  };
  const overlaySession = {
    ...session,
    end: (edit: PointEdit) => {
      session.end(edit);
      if (!session.active()) setFrozen(null);
    },
    cancel: (edit: PointEdit) => {
      setFrozen(null);
      session.cancel(edit);
    },
  };

  // Corners last, so where a control collapses onto its corner the corner
  // is the one on top.
  const ordered = [
    ...handles.filter((h) => h.kind !== 'corner'),
    ...handles.filter((h) => h.kind === 'corner'),
  ];

  return (
    <HandleOverlay width={width} height={height} className={className} session={overlaySession} hold={ownHold(props)}>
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
          onDrag={(p, phase) => emit(handle, p, phase)}
        />
      ))}
    </HandleOverlay>
  );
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
