import { cssTokens, isDelim, splitTopLevel } from '@weasel-js/svg';

const RELATIVE = /^\s*[>+~]/;

/** `branch` with each nesting `&` replaced by `parent`, or null where it holds none: one in a string or an escape is text. */
function withParent(branch: string, parent: string): string | null {
  let out = '';
  let from = 0;
  for (const token of cssTokens(branch)) {
    if (!isDelim(token, '&')) continue;
    out += branch.slice(from, token.start) + parent;
    from = token.end;
  }
  return from === 0 ? null : out + branch.slice(from);
}

/**
 * `selector` made whole, with `&` standing for `parent`. A branch opening on a combinator is relative to `parent`, and
 * where `nested`, as inside a style rule but not an `@scope`, so is one that does not name its parent.
 */
export function nestedSelector(selector: string, parent: string, nested = true): string {
  return splitTopLevel(selector, ',')
    .map((part) => {
      const branch = part.trim();
      const named = withParent(branch, parent);
      return RELATIVE.test(branch) || (nested && named === null) ? `${parent} ${named ?? branch}` : (named ?? branch);
    })
    .join(', ');
}
