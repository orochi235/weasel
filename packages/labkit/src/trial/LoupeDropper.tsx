import type { SurfaceContribution } from '@weasel-js/core';
import { type ReactNode, useMemo, useState } from 'react';
import { CameraContributionsContext } from '../canvas/cameraContributions';
import { HostActions } from '../canvas/HostActions';
import { useDropperPick } from './dropperPick';

const NO_CONTRIBUTIONS: readonly SurfaceContribution[] = [];

/**
 * The trial's eyedropper, around the trial's body: while it is on, every camera in the body installs its `loupe.pick`
 * as a contribution, and a dispatcher of its own over the body takes a click outside them. It finds the body from a
 * hidden marker of its own.
 */
export function LoupeDropper({ children }: { children: ReactNode }) {
  const [marker, setMarker] = useState<HTMLElement | null>(null);
  const pick = useDropperPick(() => marker?.ownerDocument);
  const body = marker?.closest<HTMLElement>('.lk-trial__body') ?? null;
  const hostRef = useMemo(() => ({ current: body }), [body]);
  const actions = useMemo(() => (pick ? [pick] : []), [pick]);
  const contributions = useMemo<readonly SurfaceContribution[]>(
    () =>
      pick
        ? [{ id: 'lk-eyedropper', eligibility: { always: true }, actions: [pick] }]
        : NO_CONTRIBUTIONS,
    [pick],
  );
  return (
    <CameraContributionsContext.Provider value={contributions}>
      {children}
      <span hidden ref={setMarker} />
      {pick && body ? <HostActions hostRef={hostRef} actions={actions} pointer /> : null}
    </CameraContributionsContext.Provider>
  );
}
