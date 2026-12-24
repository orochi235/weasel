import type { Plugin } from 'vite';

/**
 * With `WEASEL_RELATED_AS_SOURCE` set, `vitest related` treats a module this config imports as ordinary source: it runs
 * the test files that import it, not every test file. Vitest runs them all for any of its config's dependencies, and
 * this config imports forge's watch, wrapper and story modules, so a fix to one of those verified against the whole
 * suite (weasel's fix run 1164, 55k tests, 2026-12-23). skulkr's verify sets it; the landing gate runs the whole suite
 * anyway. Only the config file itself still means every test.
 */
export function relatedAsSource(env: NodeJS.ProcessEnv = process.env): Plugin {
  return {
    name: 'weasel:related-as-source',
    configResolved(config) {
      if (!env.WEASEL_RELATED_AS_SOURCE) return;
      const own = config.configFile;
      (config as { configFileDependencies: string[] }).configFileDependencies = config.configFileDependencies.filter((file) => file === own);
    },
  };
}
