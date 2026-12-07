import { useState } from 'react';
import type { TrialInfo } from '../state/types';
import { AnnotationOverlay } from './AnnotationOverlay';
import { useTargetChanges } from './targetChanges';
import type { AnnotationsApi, AnnotationsCapability } from './types';

/** Props for `<AnnotationTargets>`. */
export interface AnnotationTargetsProps {
  capability: AnnotationsCapability;
  state: unknown;
  config: unknown;
  /** The trial these targets belong to. `capability.targets` is told it, so a
   *  consumer holding per-trial refs can hand back this trial's. */
  trial: TrialInfo;
  annotations: AnnotationsApi;
  activeToolId: string | null;
  /** Called when a target's element attaches, resizes or scrolls, which can change what `capability.targets`
   *  answers with no render of the trial: chrome reading the targets through the store reads them again. */
  onTargetsChange?: () => void;
}

/** One overlay per region the instrument said accepts marks. */
export function AnnotationTargets({
  capability,
  state,
  config,
  trial,
  annotations,
  activeToolId,
  onTargetsChange,
}: AnnotationTargetsProps) {
  const targets = capability.targets(state, config, trial);
  const [marker, setMarker] = useState<HTMLElement | null>(null);
  // The trial's body, which the instrument renders its targets into; outside a trial, whatever holds this.
  const scope = marker?.closest('.lk-trial__body') ?? marker?.parentElement ?? null;
  useTargetChanges(
    targets.map((t) => t.ref),
    scope,
    onTargetsChange,
  );

  return (
    <>
      <span hidden ref={setMarker} />
      {targets.map((t) => (
        <AnnotationOverlay
          key={t.id}
          target={t}
          scene={annotations.openScene(t.id)}
          meaning={capability.meaning}
          config={config}
          activeToolId={activeToolId}
        />
      ))}
    </>
  );
}
