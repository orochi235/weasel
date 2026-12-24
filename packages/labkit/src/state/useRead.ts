import { useEffect, useState } from 'react';

/** Something opened on storage that may not have been readable yet. */
interface Readable {
  /** Resolves once what is stored has been read; never where it was closed first. */
  whenRead(): Promise<void>;
}

/** Whether `opened` holds what is stored: `atOpen`, or once its late read lands. Until then a provider shows its
 *  fallback, since a value shown and edited before the read would queue a write over the stored one. */
export function useRead(opened: Readable | null, atOpen: boolean): boolean {
  const [read, setRead] = useState(false);
  useEffect(() => {
    if (!opened || atOpen) return;
    let live = true;
    void opened.whenRead().then(() => {
      if (live) setRead(true);
    });
    return () => {
      live = false;
    };
  }, [opened, atOpen]);
  return atOpen || read;
}
