import type { ConfigSchema } from '@weasel-js/labkit/config';
import { type RefObject, useContext, useEffect, useMemo } from 'react';
import { LoupeCaptureContext } from './captureContext';
import { trialPayload } from './capturePayload';
import type { LabConditions } from './conditions';
import { createPixelsSource, type PixelsSource } from './pixelsSource';

/**
 * The workshop's Pixels source, capturing whichever trial lies under a lens as it renders against the lab now; null
 * where no dev server takes captures. Every attached lens looks again whenever a trial's inputs change.
 */
export function usePixelsSource(
  lab: RefObject<LabConditions>,
  /** A trial's config schema by its id, read at each capture; none where unknown. */
  schemaOf: RefObject<(trialId: string) => ConfigSchema<unknown> | null> | null = null,
): PixelsSource | null {
  const capture = useContext(LoupeCaptureContext);
  const source = useMemo(
    () =>
      capture
        ? createPixelsSource({
            base: capture.base,
            payloadFor: (hit, dpr, c) =>
              trialPayload(capture.trials.get(hit.trialId), lab.current, hit, dpr, c, schemaOf?.current(hit.trialId)),
            revision: capture.revision.get,
            subscribeRevision: capture.revision.subscribe,
          })
        : null,
    [capture, lab, schemaOf],
  );
  useEffect(() => (source && capture ? capture.trials.subscribe(() => source.remeasure()) : undefined), [source, capture]);
  useEffect(() => () => source?.dispose(), [source]);
  return source;
}
