import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOwn } from './ownKeys.ts';
import { html } from './html.ts';

const DIR = 'node_modules/.forge';
type Source = string | Uint8Array;

const PAGES: Record<string, string> = { index: 'shell-entry.js', frame: 'frame-entry.js' };

/** Writes a build document per forge page under `<root>/node_modules/.forge`, returning them as build inputs. */
export function writePages(root: string, title?: string): Record<string, string> {
  const dir = join(root, DIR);
  mkdirSync(dir, { recursive: true });
  return Object.fromEntries(
    Object.entries(PAGES).map(([name, entry]) => {
      const file = join(dir, `${name}.html`);
      writeFileSync(file, html(entry, 'build', title));
      return [name, file];
    }),
  );
}

/** The attributes vite rewrites asset URLs in, `srcset`'s list of them included. */
const URL_ATTRIBUTES: ReadonlySet<string> = new Set(['src', 'href', 'xlink:href', 'srcset', 'imagesrcset', 'poster', 'content']);

/** An attribute, its name and its value, quoted either way or not at all. */
const ATTRIBUTE = /(\s([^\s"'=<>/]+)\s*=\s*)("[^"]*"|'[^']*'|[^\s"'=<>`]+)/g;

/** A URL in an attribute value written from two directories down: at its start, or after a `srcset` comma. */
const NESTED_URL = /(^["']?\s*|,\s*)\.\.\/\.\.\//g;

const HTML_TOKEN = /<!--[\s\S]*?(?:-->|$)|(<(script|style|title|textarea)(?=[\s/>])(?:[^"'<>]|"[^"]*"|'[^']*')*>)([\s\S]*?(?:<\/\2\s*>|$))|(<[a-z][^\s/"'<>]*(?:[^"'<>]|"[^"]*"|'[^']*')*>)|<![^>]*>|<\/[^>]*>/gi;

function rewriteTag(tag: string): string {
  return tag.replace(ATTRIBUTE, (all, lead: string, name: string, value: string) =>
    URL_ATTRIBUTES.has(name.toLowerCase()) ? lead + value.replace(NESTED_URL, '$1./') : all,
  );
}

/** Vite wrote a relative base's URLs from two directories down. The documents now sit at the output root. */
function up(source: Source): string {
  const document = typeof source === 'string' ? source : new TextDecoder().decode(source);
  return document.replace(HTML_TOKEN, (token, rawStart?: string, _name?: string, rawContent?: string, start?: string) => {
    if (rawStart !== undefined) return rewriteTag(rawStart) + rawContent;
    return start === undefined ? token : rewriteTag(start);
  });
}

/** Replaces the documents vite emitted at their input path with copies at the output root. */
export function hoistPages(
  bundle: Record<string, { type: string; source?: Source }>,
  emit: (file: { type: 'asset'; fileName: string; source: Source }) => void,
): void {
  for (const name of Object.keys(PAGES)) {
    const from = `${DIR}/${name}.html`;
    const asset = getOwn(bundle, from);
    if (asset?.type !== 'asset' || asset.source === undefined) continue;
    delete bundle[from];
    emit({ type: 'asset', fileName: `${name}.html`, source: up(asset.source) });
  }
}
