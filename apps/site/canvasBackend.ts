import type { CanvasBackend } from '@weasel-js/core';
import { hasOwnKey } from '@weasel-js/registry';

/** Every backend, as a record so a backend added to `CanvasBackend` fails to compile until it is listed here. */
const BACKENDS: Readonly<Record<CanvasBackend, true>> = { webgl2: true, webgpu: true, auto: true };

/** The backend `?backend=` names, which every canvas on the site paints with. Default `'webgl2'`. */
export function backendFromUrl(search = typeof window === 'undefined' ? '' : window.location.search): CanvasBackend {
  const asked = new URLSearchParams(search).get('backend');
  return asked !== null && hasOwnKey(BACKENDS, asked) ? asked : 'webgl2';
}
