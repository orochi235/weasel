import { lazy, type ReactNode, Suspense } from 'react';

/** What a lab hands a loupe preset as it mounts it. */
export type LoupeMountProps = Record<never, never>;

/** A loupe a `<Lab>` mounts over its body: `<Lab loupe={preset} />`. `id` is its overlay contribution's. */
export interface LoupePreset {
  id: string;
  mount: (props: LoupeMountProps) => ReactNode;
}

// Loaded only when mounted, so a lab with another preset or none never loads the lens overlay.
const LabLoupe = lazy(() => import('./lens/LabLoupe').then((m) => ({ default: m.LabLoupe })));

/** The kit's full loupe, `<LabLoupe>`: every `<Lab>` mounts it unless told `loupe={false}` or another preset. */
export const LOUPE_FULL: LoupePreset = {
  id: 'lk-loupe',
  mount: () => (
    <Suspense fallback={null}>
      <LabLoupe />
    </Suspense>
  ),
};
