/**
 * The dep behind the clipboard.
 */
import type { WorldPoint } from '@weasel-js/routing';

/**
 * Clipboard dep — the imperative surface `@weasel-js/editing`'s `useClipboardOps` returns.
 *
 * Consumers publish their live clipboard through `useDepSource('clipboard',
 * …)` from inside the `<DepRegistryProvider>` (i.e. under `<SceneCanvas>`).
 * The kit deliberately does not build one for them: `useClipboardOps` needs
 * an adapter and a selection reader that only the consumer can supply.
 */
export interface ClipboardDep {
  /** Copies `ids`, or the selection when no ids are given, and says whether anything was copied. Cut deletes
   *  only on `true`. */
  copy(ids?: readonly string[]): boolean;
  paste(at?: WorldPoint): void;
  isEmpty(): boolean;
}
