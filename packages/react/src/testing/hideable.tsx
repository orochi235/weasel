import { Suspense, type ReactNode } from 'react';
import { Hang } from './abandonRender';

/** `children` behind a Suspense boundary, which hides them, still mounted, while `hidden`. */
export function Hideable({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      {children}
      <Hang hang={hidden} />
    </Suspense>
  );
}
