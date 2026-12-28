import { basename } from 'node:path';
import type { UnpluginOptions } from 'unplugin';
import type { Lang } from './parse.ts';

export type PluginBuild = Parameters<NonNullable<NonNullable<UnpluginOptions['esbuild']>['setup']>>[0];
type Loader = NonNullable<PluginBuild['initialOptions']['loader']>[string];

// esbuild's own loader for each extension it reads as code, a file with none included.
const ESBUILD_LOADERS: Record<string, Loader> = { '': 'js', '.js': 'js', '.mjs': 'js', '.cjs': 'js', '.jsx': 'jsx', '.ts': 'ts', '.mts': 'ts', '.cts': 'ts', '.tsx': 'tsx' };
const GRAMMARS: readonly string[] = ['js', 'jsx', 'ts', 'tsx'] satisfies Lang[];

const own = (map: Record<string, Loader> | undefined, ext: string) => (map && Object.hasOwn(map, ext) ? map[ext] : undefined);

/** Each extension of a file name, longest first, or the empty one of a name with no dot. */
function extensionsOf(name: string): string[] {
  const out: string[] = [];
  for (let at = name.indexOf('.'); at >= 0; at = name.indexOf('.', at + 1)) out.push(name.slice(at));
  return out.length > 0 ? out : [''];
}

/**
 * The loader esbuild gives each module: its build's `loader` option by the longest extension it lists, case and all, else
 * esbuild's own for code, else none.
 */
export function buildLoaders() {
  let given: Record<string, Loader> | undefined;
  const loaderOf = (id: string): Loader | undefined => {
    for (const ext of extensionsOf(basename(id.split('?')[0]!))) {
      const hit = own(given, ext);
      const loader = hit === undefined || hit === 'default' ? own(ESBUILD_LOADERS, ext) : hit;
      if (loader) return loader;
    }
    return undefined;
  };
  return {
    /** unplugin's esbuild options. Its own default loader guesses from the extension and would override the build's `loader` option. */
    options: {
      config: (options: PluginBuild['initialOptions']) => void (given = options.loader),
      loader: (_code: string, id: string) => loaderOf(id) ?? 'default',
    },
    /** The grammar a module is read in, or `undefined` for one loaded as something other than code, such as text or an asset. */
    langOf: (id: string): Lang | undefined => {
      const loader = loaderOf(id);
      return loader !== undefined && GRAMMARS.includes(loader) ? (loader as Lang) : undefined;
    },
  };
}

/**
 * The grammar a module type the build names sets: `ts`, `tsx` or `jsx`. `js` sets none, no better than the extension's
 * guess (a later plugin may compile JSX in it), nor does no type at all; `false` is a type that is not code (`text`,
 * `json`, `css`, `asset` and the like), a module to skip.
 */
export function langOfModuleType(type: string | undefined): Lang | undefined | false {
  if (type === undefined || type === 'js') return undefined;
  return type === 'ts' || type === 'tsx' || type === 'jsx' ? type : false;
}

/** The module type a transform hook's third argument names, as rolldown and vite give one. */
export function moduleTypeIn(hookMeta: unknown): string | undefined {
  const type = hookMeta !== null && typeof hookMeta === 'object' && 'moduleType' in hookMeta ? hookMeta.moduleType : undefined;
  return typeof type === 'string' ? type : undefined;
}
