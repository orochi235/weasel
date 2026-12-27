import type { WalkSkipped } from '@weasel-js/core/routing';

/** What settled an input whose bindings were never walked. */
export const SETTLED_BY: Record<WalkSkipped, string> = {
  'in-flight': 'a gesture in flight took the input',
  keymap: 'the open keymap settled the input',
};
