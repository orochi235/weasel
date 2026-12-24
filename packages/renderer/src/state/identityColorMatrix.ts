import { IDENTITY_COLOR_MATRIX as ENGINE_IDENTITY } from './GroupState';

/** Row-major 4×5 color matrix identity. A copy of the one the engine draws with, so writing to it
 *  changes nothing a renderer already uses. */
export const IDENTITY_COLOR_MATRIX = new Float32Array(ENGINE_IDENTITY);
