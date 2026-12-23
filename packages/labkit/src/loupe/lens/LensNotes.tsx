import { createContext, type ReactNode, useContext, useState } from 'react';
import { createPortal } from 'react-dom';

/** Where a {@link LensReason} below writes: the notes' own row, or null where no notes are above. */
export const ReasonHostContext = createContext<HTMLElement | null>(null);

/** Lays out what a lens writes across the top of its interior: a source's {@link LensReason}, then `readouts`. */
export function LensNotes({ readouts, children }: { readouts: ReactNode; children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  return (
    <ReasonHostContext.Provider value={host}>
      {children}
      <div className="lk-lens-notes">
        <div ref={setHost} className="lk-lens-notes__reason" />
        {readouts}
      </div>
    </ReasonHostContext.Provider>
  );
}

/** Why a lens cannot show its source, among the lens's notes; in place where no {@link LensNotes} is above. */
export function LensReason({ children }: { children: string }) {
  const host = useContext(ReasonHostContext);
  const reason = <div className="lk-lens-reason">{children}</div>;
  return host ? createPortal(reason, host) : reason;
}
