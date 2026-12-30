import { useCallback, useEffect, useRef, useState } from 'react';
import { after } from '@weasel-js/registry';
import { useEditTarget } from './editTarget';

/**
 * Live text held locally between debounced commits, so typing into a control that writes as it changes does
 * not write on every keystroke; `PARAMS_TEXT_WAIT_MS` says how long each surface waits. Locally controlled
 * between commits, which means it has to notice the value changing underneath it. `flush` writes text still
 * waiting now: a field settling its edit sends its last draft before the commit.
 * The owner must apply or refuse each write before the next render. Rendering with the previous
 * value counts as refusal and restores that value in the field.
 */
export function useDebouncedText(
  value: string,
  write: (value: string) => void,
  debounceMs: number,
): { local: string; type: (next: string) => void; flush: () => void } {
  const [local, setLocal] = useState(value);
  const lastExternal = useRef(value);
  // Counts writes, so the check below runs after one even when the owner refuses it and `value` stays put.
  const [writes, setWrites] = useState(0);
  // The text typed since the last write, and the timer that will write it.
  const pending = useRef<{ text: string; cancel: () => void } | null>(null);
  const latestWrite = useRef(write);
  useEffect(() => {
    latestWrite.current = write;
  });

  const settle = useCallback((commit: boolean): void => {
    const waiting = pending.current;
    if (waiting === null) return;
    pending.current = null;
    waiting.cancel();
    if (!commit) return;
    lastExternal.current = waiting.text;
    latestWrite.current(waiting.text);
    setWrites((n) => n + 1);
  }, []);

  useEffect(() => {
    if (value !== lastExternal.current) {
      // Replaced from outside (a reset), or a write the owner refused: text still waiting would overwrite it.
      settle(false);
      lastExternal.current = value;
      setLocal(value);
    }
  }, [value, writes, settle]);

  // A row that unmounts inside the debounce window (a closing popover, a tab
  // switch) still owes its last keystrokes.
  useEffect(() => () => settle(true), [settle]);
  useEditTarget(() => settle(true));

  return {
    local,
    type: (next) => {
      setLocal(next);
      settle(false);
      pending.current = { text: next, cancel: after(debounceMs, () => settle(true)) };
      if (debounceMs === 0) settle(true);
    },
    flush: () => settle(true),
  };
}
