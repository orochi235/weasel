import { isDev } from '@weasel-js/react';
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { Instrument } from '../instrument/types';
import { type TrialOrbit, TrialOrbitContext } from './useTrialOrbit';
import { install3dWatch, watch3d } from './watch3d';

/** Tells the trial around it that a `useOrbitView` draws a 3D view there; returns the call that withdraws it. */
export const OrbitViewContext = createContext<(() => () => void) | null>(null);

/** How a trial with no camera draws 3D, or `null` while it draws none — what
 *  the title bar's dev-time mark reads. */
export const CameraMissingContext = createContext<string | null>(null);

const INERT: TrialOrbit = {
  camera: null,
  setCamera: () => {},
  home: () => {},
  viewportRef: () => {},
};

/**
 * What a 3D view inside a trial draws through: the trial's orbit camera, with
 * `viewportRef` for the element the scene is drawn in, so the camera's
 * gestures land there. Call it from whatever renders the scene — three.js, raw
 * WebGL, a surface tile. In a trial whose instrument declares no `orbit` the
 * camera is `null` and nothing moves it, and in development the trial warns.
 */
export function useOrbitView(): TrialOrbit {
  const hold = useContext(OrbitViewContext);
  useEffect(() => hold?.(), [hold]);
  return useContext(TrialOrbitContext) ?? INERT;
}

const warned = new WeakSet<Instrument>();

function warnOfNoCamera(instrument: Instrument, how: string): void {
  if (warned.has(instrument)) return;
  warned.add(instrument);
  console.warn(
    `[labkit] instrument "${instrument.name}" draws a 3D view (${how}), but declares no \`orbit\`, so the trial has no camera: nothing labkit owns turns, dollies, pans, or homes it, and Clone, Reset, and the zoom controls pass it by. Declare \`orbit: {}\` for the trial's orbit camera, \`orbit: { fixed: true }\` for one that holds still, or \`orbit: false\` if the instrument keeps a camera of its own.`,
  );
}

/**
 * Provides a trial's orbit to `useTrialOrbit` and `useOrbitView`. In
 * development it also watches for a 3D view drawn in a trial whose instrument
 * leaves `orbit` undeclared — through `useOrbitView`, a three.js renderer in
 * its DOM, or WebGL or WebGPU depth testing on a canvas there — and warns once per
 * instrument and marks the title bar.
 */
export function TrialOrbitProvider({
  orbit,
  instrument,
  root,
  children,
}: {
  orbit: TrialOrbit | null;
  instrument: Instrument;
  /** The trial's own element, which the watch hears of renderers inside. */
  root: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const undeclared = instrument.orbit === undefined && isDev();
  // Ahead of the instrument's effects, which is where a renderer is built.
  if (undeclared) install3dWatch();
  // A view the watch finds has no signal for when it stops drawing, so it stays found for the instrument it was
  // found for. A replacement subscribes again, and the watch reports the renderers still in the trial to it. A
  // `useOrbitView` holds the mark only while it is mounted.
  const [found, setFound] = useState<{ instrument: Instrument; how: string } | null>(null);
  const [holders, setHolders] = useState(0);
  const declare = useCallback(
    (how: string) => {
      if (!undeclared) return;
      warnOfNoCamera(instrument, how);
      setFound((was) => (was?.instrument === instrument ? was : { instrument, how }));
    },
    [undeclared, instrument],
  );
  const hold = useCallback(() => {
    if (!undeclared) return () => {};
    warnOfNoCamera(instrument, 'useOrbitView');
    setHolders((n) => n + 1);
    return () => setHolders((n) => n - 1);
  }, [undeclared, instrument]);
  useEffect(() => {
    const el = root.current;
    return undeclared && el ? watch3d(el, declare) : undefined;
  }, [undeclared, root, declare]);
  const missing =
    holders > 0 ? 'useOrbitView' : found?.instrument === instrument ? found.how : null;
  return (
    <TrialOrbitContext.Provider value={orbit}>
      <OrbitViewContext.Provider value={hold}>
        <CameraMissingContext.Provider value={undeclared ? missing : null}>
          {children}
        </CameraMissingContext.Provider>
      </OrbitViewContext.Provider>
    </TrialOrbitContext.Provider>
  );
}
