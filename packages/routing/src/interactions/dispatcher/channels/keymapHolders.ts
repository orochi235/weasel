import { createHolds } from '@weasel-js/registry';

const HOLDERS = createHolds<(event: KeyboardEvent) => boolean>();

export function listKeymapHolder(keeps: (event: KeyboardEvent) => boolean): () => void {
  return HOLDERS.hold(keeps);
}

export function keptByHeldKeymap(e: KeyboardEvent): boolean {
  for (const keeps of HOLDERS.keys()) if (keeps(e)) return true;
  return false;
}
