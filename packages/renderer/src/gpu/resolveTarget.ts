import type { GpuTarget } from './types';

export function checkResolveTarget(dest: GpuTarget): void {
  if (dest.samples > 1) throw new Error('weasel: a resolve destination must be single-sampled');
}
