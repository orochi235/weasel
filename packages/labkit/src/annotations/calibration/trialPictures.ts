import { createRef, type RefObject, useEffect } from 'react';

type PictureRef = RefObject<HTMLDivElement | null>;

/** Each trial's picture element, held while the trial is mounted (`useTrialPicture`) and released once it goes. */
export function trialPictures() {
  const pictures = new Map<string, PictureRef>();
  // How many mounted `useTrialPicture`s hold each trial.
  const live = new Map<string, number>();
  const pictureFor = (trial: string): PictureRef => {
    let ref = pictures.get(trial);
    if (!ref) {
      ref = createRef<HTMLDivElement>();
      pictures.set(trial, ref);
    }
    return ref;
  };
  // A render React abandons, or a lookup after a trial closes, leaves an entry no effect will remove: every mount and
  // unmount drops what no live trial holds. A trial that commits sets its own ref again in its effect.
  const sweep = () => {
    for (const trial of [...pictures.keys()]) if (!live.has(trial)) pictures.delete(trial);
  };
  /** Holds `trial`'s picture as `ref` until the returned release is called. */
  const hold = (trial: string, ref: PictureRef): (() => void) => {
    live.set(trial, (live.get(trial) ?? 0) + 1);
    pictures.set(trial, ref);
    sweep();
    return () => {
      const left = (live.get(trial) ?? 1) - 1;
      if (left > 0) live.set(trial, left);
      else live.delete(trial);
      sweep();
    };
  };
  return { pictures, pictureFor, hold };
}

export type TrialPictures = ReturnType<typeof trialPictures>;

/** `trial`'s picture, held in `p` for as long as the calling component is mounted. */
export function useTrialPicture(p: TrialPictures, trial: string): PictureRef {
  const ref = p.pictureFor(trial);
  useEffect(() => p.hold(trial, ref), [p, trial, ref]);
  return ref;
}
