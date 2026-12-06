import { createEmitter } from '@weasel-js/registry';

const reveals = createEmitter<[path: string, from: string | undefined]>();

/** Asks the story tree to show the folder at `path`, as clicking its row would. `from`, the id of the story whose
 *  breadcrumb asked, picks the folder that story sits in where other packages open one at the same path. */
export function revealInTree(path: string, from?: string): void {
  reveals.emit(path, from);
}

/** Hears `revealInTree`; returns the unsubscribe. */
export function onRevealInTree(listener: (path: string, from: string | undefined) => void): () => void {
  return reveals.subscribe(listener);
}
