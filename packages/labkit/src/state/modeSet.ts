import { createPart } from '@weasel-js/registry';

/** Whether a lab store's mode was set since it was made, to its own value included, rather than only opened at. */
export const modeSetOf = createPart((_store: object) => ({ set: false }));
