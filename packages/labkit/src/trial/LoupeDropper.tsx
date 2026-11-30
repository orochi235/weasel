import { useMemo, useState } from 'react';
import { HostActions } from '../canvas/HostActions';
import { useDropperPick } from './dropperPick';

/** The eyedropper over the trial's body, outside its cameras. It finds the body from a hidden marker of its own. */
export function LoupeDropper() {
  const pick = useDropperPick();
  const [marker, setMarker] = useState<HTMLElement | null>(null);
  const body = marker?.closest<HTMLElement>('.lk-trial__body') ?? null;
  const hostRef = useMemo(() => ({ current: body }), [body]);
  const actions = useMemo(() => (pick ? [pick] : []), [pick]);
  return (
    <>
      <span hidden ref={setMarker} />
      {pick && body ? <HostActions hostRef={hostRef} actions={actions} pointer /> : null}
    </>
  );
}
