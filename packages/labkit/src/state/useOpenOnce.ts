import { isDev } from '@weasel-js/react';
import { getOwn } from '@weasel-js/registry';
import { useEffect, useRef, useState } from 'react';

interface Closable {
  close(): unknown;
}

interface Entry<T> {
  value: T | null;
  pending: Promise<T> | null;
  mounts: number;
  /** Its close went ahead: nothing it holds or will hold is handed out again. */
  closed: boolean;
}

function openEntry<T>(open: () => T | Promise<T>): Entry<T> {
  const result = open();
  if (!(result instanceof Promise))
    return { value: result, pending: null, mounts: 0, closed: false };
  return { value: null, pending: result, mounts: 0, closed: false };
}

/** One more mount of `e`; the returned unmount closes what it holds once no mount is left, and then calls
 *  `closed`. The close waits a microtask, and the remount React StrictMode performs right after its rehearsal
 *  unmount cancels it. */
function mount<T extends Closable>(e: Entry<T>, closed?: () => void): () => void {
  e.mounts += 1;
  return () => {
    e.mounts -= 1;
    queueMicrotask(() => {
      if (e.mounts > 0 || e.closed) return;
      e.closed = true;
      closed?.();
      if (e.value) void e.value.close();
      else
        void e.pending?.then(
          (opened) => {
            if (e.mounts === 0) void opened.close();
          },
          () => {},
        );
    });
  };
}

/**
 * Open something once for a component's lifetime, from its mount effect, so a render React abandons
 * opens nothing: returns null until then, and until `open`'s promise settles. A rejected open is
 * thrown from render, for an error boundary. Closed on unmount, and opened once under StrictMode. Effects
 * disconnected long enough for the close to go ahead and then connected again, as a hidden `<Activity>` shown
 * again does, open afresh rather than hand out what was closed. A null `open`, read at mount, opens nothing.
 */
export function useOpenOnce<T extends Closable>(open: (() => T | Promise<T>) | null): T | null {
  const entry = useRef<Entry<T> | null>(null);
  const opener = useRef(open);
  const [value, setValue] = useState<T | null>(null);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  if (failure) throw failure.error;

  useEffect(() => {
    const first = opener.current;
    if (!first) return;
    entry.current ??= openEntry(first);
    const e = entry.current;
    let live = true;
    if (e.value) setValue(e.value);
    void e.pending?.then(
      (opened) => {
        e.value = opened;
        if (live && !e.closed) setValue(opened);
      },
      (error: unknown) => {
        if (live && !e.closed) setFailure({ error });
      },
    );
    const unmount = mount(e, () => {
      if (entry.current === e) entry.current = null;
      setValue(null);
    });
    return () => {
      live = false;
      unmount();
    };
  }, []);

  return value;
}

/** Close `held`, made during render, once the component unmounts, as `useOpenOnce` closes what it opens. Made in
 *  render, it cannot be opened again, so effects connected again after the close (a hidden `<Activity>` shown
 *  again) keep it closed: hold only something that still works once closed, as `Lab`'s unstored records do. */
export function useCloseOnUnmount(held: Closable | null): void {
  const entry = useRef<Entry<Closable> | null>(
    held && { value: held, pending: null, mounts: 0, closed: false },
  );
  useEffect(() => (entry.current ? mount(entry.current) : undefined), []);
}

/** Warn once, in development, when a prop read only at mount changes after it. */
export function useWarnIgnoredChange(component: string, props: Record<string, unknown>): void {
  const first = useRef(props);
  const warned = useRef(false);
  // In an effect, so only props that committed are compared.
  useEffect(() => {
    if (!isDev() || warned.current) return;
    for (const key of Object.keys(props)) {
      if (Object.is(getOwn(first.current, key), props[key])) continue;
      warned.current = true;
      console.warn(
        `[labkit] ${component} reads \`${key}\` once, at mount; a later change is ignored`,
      );
      return;
    }
  });
}
