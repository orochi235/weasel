import { copyText } from '@weasel-js/react';
import { useRef, useState } from 'react';

/** How a clipboard write went: still waiting, written, or refused. */
export type CopyStatus = 'pending' | 'copied' | 'failed';

/**
 * Writes text to the clipboard and keeps how the newest write went. `statusOf(text)` is that write's status while it
 * wrote `text`, and `null` once the text shown has moved on, so a message never describes other text. A slower,
 * older write cannot settle a newer one's status.
 */
export function useClipboardCopy() {
  const [copy, setCopy] = useState<{ text: string; status: CopyStatus } | null>(null);
  const presses = useRef(0);
  const write = (text: string) => {
    const id = ++presses.current;
    setCopy({ text, status: 'pending' });
    void copyText(text).then((ok) => {
      if (id === presses.current) setCopy({ text, status: ok ? 'copied' : 'failed' });
    });
  };
  const statusOf = (text: string | null): CopyStatus | null => (copy !== null && copy.text === text ? copy.status : null);
  return { write, statusOf };
}

/** What a settled clipboard write says: that it was written, or that the reader should copy from the box shown. */
export function CopyNote({ status, className }: { status: CopyStatus | null; className?: string }) {
  if (status === 'copied') return <p role="status" className={className}>Copied to the clipboard.</p>;
  if (status === 'failed') return <p role="status" className={className}>Could not copy to the clipboard. Copy it from the box above.</p>;
  return null;
}
