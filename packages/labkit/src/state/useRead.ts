import { useEffect, useState } from 'react';

/** Something opened on storage that may not have been readable yet. */
interface Readable {
  readonly readAtOpen: boolean;
  /** Resolves once what is stored has been read; never where it was closed first. */
  whenRead(): Promise<void>;
}

/** Whether `opened` holds what is stored: `readAtOpen`, or once its late read lands. Until then a provider shows its
 *  fallback, since a value shown and edited before the read would queue a write over the stored one. */
export function useRead(opened: Readable | null): boolean {
  const [read, setRead] = useState<Readable | null>(null);
  useEffect(() => {
    if (!opened || opened.readAtOpen) return;
    let live = true;
    void opened.whenRead().then(() => {
      if (live) setRead(opened);
    });
    return () => {
      live = false;
    };
  }, [opened]);
  return opened !== null && (opened.readAtOpen || read === opened);
}
