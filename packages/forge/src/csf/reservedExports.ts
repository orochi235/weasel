import { API_EXPORT } from '../story/api.ts';
import { PROP_ARG_TYPES_EXPORT } from './propArgTypes.ts';

/** The exports of a CSF file that are never stories, which the index and the loader both pass over. */
export const RESERVED_CSF_EXPORTS: ReadonlySet<string> = new Set([
  'default',
  '__esModule',
  '__namedExportsOrder',
  API_EXPORT,
  PROP_ARG_TYPES_EXPORT,
]);
