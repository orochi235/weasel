import { AnnotationTargets } from '../annotations/controls/AnnotationTargets';
import type { TargetCanvas } from '../annotations/overlay/canvasTarget';
import type { AnnotationsApi } from '../annotations/types';
import type { Instrument } from '../instrument/types';
import type { TrialRecord } from '../state/types';

/** Props for `TrialMarkOverlays`. */
export interface TrialMarkOverlaysProps {
  /** The instrument's annotations while the lab shows marks; with none, nothing is drawn. */
  capability: Instrument['annotations'];
  record: TrialRecord;
  /** As `TrialInfo.mount`. */
  mount: object;
  canvas: TargetCanvas | null;
  /** The config as the trial ran it, reports laid over. */
  config: unknown;
  edits: { annotations: AnnotationsApi; targetsChanged: () => void };
  activeToolId: string | null;
}

/**
 * A trial's annotation overlays, rendered beside its body rather than inside it: an overlay portals itself into the
 * surface container, so where it sits in the tree decides only when its effects run, which is after the instrument's
 * refs have attached.
 */
export function TrialMarkOverlays({
  capability,
  record,
  mount,
  edits,
  ...targets
}: TrialMarkOverlaysProps) {
  if (!capability) return null;
  return (
    <AnnotationTargets
      {...targets}
      capability={capability}
      state={record.state}
      trial={{ id: record.id, mount, view: record.view }}
      annotations={edits.annotations}
      onTargetsChange={edits.targetsChanged}
    />
  );
}
