import { createEmitter } from '@weasel-js/registry';
import { createContext, useContext, useState } from 'react';
import { createSaveRecords } from './saveRecords';

export interface RevealRequest {
  readonly name: string;
  readonly trialId: string;
}

export function createCssVarsState() {
  const reveals = createEmitter<[RevealRequest]>();
  let focused: string | null = null;
  let pending: RevealRequest | null = null;
  const saves = createSaveRecords();

  return {
    saves,
    focus(trialId: string | null) {
      if (trialId !== focused) pending = null;
      focused = trialId;
    },
    reveal(name: string) {
      if (focused === null) return;
      pending = { name, trialId: focused };
      reveals.emit(pending);
    },
    subscribeReveal(fn: (request: RevealRequest) => void, replay = true) {
      const off = reveals.subscribe(fn);
      if (replay && pending !== null) fn(pending);
      return off;
    },
    pending: () => pending,
    finish(request: RevealRequest) {
      if (pending === request) pending = null;
    },
  };
}

export const CssVarsStateContext = createContext<ReturnType<typeof createCssVarsState> | null>(null);

export function useSaveRecords() {
  const workshop = useContext(CssVarsStateContext);
  const [local] = useState(() => workshop?.saves ?? createSaveRecords());
  return workshop?.saves ?? local;
}
