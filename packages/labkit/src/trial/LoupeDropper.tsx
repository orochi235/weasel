import { useLatest } from '@weasel-js/react';
import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { createLabLoupeSwitch, LabLoupeSwitchContext, LoupeSwitchContext } from './loupeSwitch';

const NONE = createLabLoupeSwitch();

/**
 * The trial's eyedropper: while it is on and the lab has a loupe mounted, a click on the trial's body picks the color
 * the loupe shows there instead of reaching the instrument. It finds the body from a hidden marker of its own.
 */
export function LoupeDropper() {
  const lab = useContext(LabLoupeSwitchContext) ?? NONE;
  const trial = useContext(LoupeSwitchContext);
  const mounted = useSyncExternalStore(lab.subscribe, lab.mounted, lab.mounted);
  const on = mounted && (trial?.dropper ?? false);
  const [marker, setMarker] = useState<HTMLElement | null>(null);
  const latest = useLatest({ sample: lab.sample, pick: trial?.pick });
  useEffect(() => {
    const body = marker?.closest<HTMLElement>('.lk-trial__body');
    if (!on || !body) return;
    const click = (e: MouseEvent) => {
      const hex = latest.current.sample({ x: e.clientX, y: e.clientY });
      if (hex === null) return;
      e.preventDefault();
      e.stopPropagation();
      latest.current.pick?.(hex);
    };
    body.addEventListener('click', click, { capture: true });
    return () => body.removeEventListener('click', click, { capture: true });
  }, [on, marker, latest]);
  return <span hidden ref={setMarker} />;
}
