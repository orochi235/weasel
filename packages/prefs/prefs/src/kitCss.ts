import { kebab, type PrefsCssOptions } from './css';

/**
 * `prefsCss` names for the kit's own settings: `tree.typeaheadMs` writes as
 * `--wzl-kit-tree-typeahead-ms`, clear of theme tokens. With `at`, only the
 * leaves under it are written, each named from below it; a selector outside
 * `at` keeps its whole path, under `data-wzl-app-` so it never meets a name from
 * inside: `mode` is `data-wzl-app-mode` beside `kit.mode`'s `data-wzl-kit-mode`.
 */
export function kitSettingsCssOptions(at?: string): PrefsCssOptions {
  const under = (path: string): string | null => {
    if (at === undefined || at === '') return path;
    return path.startsWith(`${at}.`) ? path.slice(at.length + 1) : null;
  };
  return {
    property: (path) => {
      const rest = under(path);
      return rest === null ? null : `--wzl-kit-${kebab(rest)}`;
    },
    attribute: (selector) => {
      const rest = under(selector);
      return rest === null ? `data-wzl-app-${kebab(selector)}` : `data-wzl-kit-${kebab(rest)}`;
    },
  };
}
