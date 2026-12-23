import type { GpuTarget } from './types';

export function checkResolveTarget(source: GpuTarget, dest: GpuTarget): void {
  if (source === dest) throw new Error('weasel: a resolve requires distinct source and destination targets');
  if (dest.samples > 1) throw new Error('weasel: a resolve destination must be single-sampled');
}
