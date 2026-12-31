import { getProgramSource, programSourceRegistry } from '@weasel-js/renderer';

/** Listen for source replacements among the programs a surface draws. */
export function subscribeShaderSources(ids: readonly string[], redraw: () => void): () => void {
  if (ids.length === 0) return () => {};
  let seen = ids.map(getProgramSource);
  return programSourceRegistry.subscribe(() => {
    const now = ids.map(getProgramSource);
    const changed = now.some((src, i) => src !== seen[i]);
    seen = now;
    if (changed) redraw();
  });
}
