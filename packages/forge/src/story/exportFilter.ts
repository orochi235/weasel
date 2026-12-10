/**
 * Whether an export name passes a regex `includeStories` or `excludeStories`, read alike by the index and the loader:
 * from the name's start when the regex is sticky, and never moved by an earlier name's test, as a `g` or `y` flag
 * would move a shared regex.
 */
export function regexFilter(pattern: string, flags: string): (name: string) => boolean {
  const re = new RegExp(pattern, flags.replaceAll('g', ''));
  return (name) => {
    re.lastIndex = 0;
    return re.test(name);
  };
}
