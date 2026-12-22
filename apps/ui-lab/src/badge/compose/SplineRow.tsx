import { type LeafRenderer, configValueAt } from '@weasel-js/labkit';
import type { BadgeBase } from '@weasel-js/ui/components/Badge';
import { OCTANT_SPLINE_MAX_ANCHORS, OCTANT_SPLINE_MIN_ANCHORS } from '@weasel-js/ui/components/Badge/geometry';
import { PropertyField } from '@weasel-js/ui/components/Properties';
import { useRef } from 'react';
import type { SplineCurve } from '../baseParams';
import type { Params } from '../params';
import { OctantSplineEditor } from './OctantSplineEditor';
import {
  anchorCount, readAnchors, splineEvaluator, splineMode, weighsEnds, withAnchor, withAnchorCount, withInsertedAnchor,
  withoutAnchor,
} from './splineAnchors';

type RowContext = Parameters<LeafRenderer>[0];

/** The curve leaf of a spline base's group: the base is the group's key, the mode its sibling. */
function SplineRow({ path, value, values, setValue, drafts, disabled }: RowContext) {
  const group = path.slice(0, path.lastIndexOf('.'));
  const base = group.slice(group.lastIndexOf('.') + 1) as BadgeBase;
  const curve = value as SplineCurve;
  const mode = splineMode((configValueAt(values, group) ?? {}) as Params);
  // The anchor helpers read the mode beside the slots, as the base does.
  const bag: Params = { ...curve, mode };
  const slotsOf = ({ mode: _mode, ...slots }: Params): Params => slots;
  const write = (next: Params) => setValue(slotsOf(next));
  // A drag, of a dot or of the count, drafts each move where the panel keeps drafts, so its release settles them
  // as one step.
  const draft = (next: Params) => (drafts?.setValue ?? setValue)(slotsOf(next));
  const anchors = readAnchors(bag);
  // The curve a count drag began from. Each move respaces it, and a move back to its count gives it back as it was.
  const countFrom = useRef<Params | null>(null);
  const counted = (count: number): Params => {
    const from = countFrom.current ?? bag;
    return count === anchorCount(from) ? from : withAnchorCount(from, count, base);
  };
  return (
    <>
      <PropertyField
        kind="number"
        control="slider"
        label="Anchors"
        value={anchorCount(bag)}
        min={OCTANT_SPLINE_MIN_ANCHORS}
        max={OCTANT_SPLINE_MAX_ANCHORS}
        step={1}
        disabled={disabled}
        onChange={(count) => {
          write(counted(count));
          countFrom.current = null;
        }}
        onInput={(count) => {
          countFrom.current ??= bag;
          draft(counted(count));
        }}
        onCancel={() => {
          countFrom.current = null;
          drafts?.cancel?.();
        }}
      />
      <OctantSplineEditor
        anchors={anchors}
        mode={mode}
        disabled={disabled}
        weighsEnds={weighsEnds(base)}
        evalAtS={splineEvaluator(base, anchors, mode)}
        onAnchorDraft={(idx, next) => draft(withAnchor(bag, idx, next))}
        onAnchorChange={(idx, next) => write(withAnchor(bag, idx, next))}
        onAnchorDelete={(idx) => write(withoutAnchor(bag, idx))}
        onAnchorAdd={(s, r) => write(withInsertedAnchor(bag, s, r))}
      />
    </>
  );
}

/** Draws a spline base's anchors as a curve editor, with the anchor count above it. */
export const splineRenderer: LeafRenderer = Object.assign((ctx: RowContext) => <SplineRow {...ctx} />, { wide: true });
