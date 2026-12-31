import { closeOf, cssTokens, splitTopLevel } from '@weasel-js/svg';
import { cssUnescape } from '@weasel-js/registry';
import { imageSource, pendingImage, selectedImage, settledImage, writeImageSource } from './captureReplaced';

/** `css` with each `url()` in it that `replace` answers for written as the answer. */
export function replaceUrls(css: string, replace: (url: string) => string | undefined, includeFragments = false): string {
  // Read token by token only where there is one to load, since embedded data is long.
  if (!(includeFragments ? /url\(/i : /url\(\s*["']?(?!["']?(?:data:|#))/i).test(css)) return css;
  let out = '';
  let from = 0;
  const tokens = [...cssTokens(css)];
  for (const [i, token] of tokens.entries()) {
    let [url, end] = [undefined as string | undefined, token.end];
    if (token.kind === 'url') url = cssUnescape(css.slice(token.start, end).replace(/^url\(\s*|\s*\)$/gi, ''));
    else if (token.kind === 'function' && token.value.toLowerCase() === 'url') {
      url = tokens.slice(i + 1).find(({ kind }) => kind !== 'space')?.value;
      end = closeOf(css, token.start) ?? css.length;
    }
    const by = url === undefined ? undefined : replace(url);
    if (by === undefined) continue;
    out += `${css.slice(from, token.start)}url("${by.replace(/["\\\n]/g, encodeURIComponent)}")`;
    from = end;
  }
  return out + css.slice(from);
}

/** `url` in full, read against `base`; undefined for one with nothing to load, or none at all. */
export function loadable(url: string, base: string): string | undefined {
  if (url === '' || /^(?:#|data:|about:)/i.test(url)) return undefined;
  try {
    return new URL(url, base).href;
  } catch {
    return undefined;
  }
}

const LOAD_MS = 15_000;

/** What `url` holds; undefined where it cannot be read, as one of another origin that does not allow it. */
async function load(url: string): Promise<Blob | undefined> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(LOAD_MS) });
    return response.ok ? await response.blob() : undefined;
  } catch {
    return undefined;
  }
}

function dataUrlOf(blob: Blob): Promise<string | undefined> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(blob);
  });
}

const [bare, fragment] = [(url: string) => url.replace(/#.*$/s, ''), (url: string) => /#.*$/s.exec(url)?.[0] ?? ''];

const XLINK = 'http://www.w3.org/1999/xlink';

/** The attributes that name an image, by the elements that have them. */
const IMAGES: readonly (readonly [selector: string, attribute: string])[] = [
  ['img, input[type="image" i]', 'src'],
  ['video', 'poster'],
  ['image, feImage', 'href'],
  ['image, feImage', 'xlink:href'],
];

function prefixSelectors(selector: string, prefix: string): string {
  let rewritten = '';
  let from = 0;
  for (const token of cssTokens(selector)) {
    if (token.kind !== 'hash') continue;
    rewritten += selector.slice(from, token.start + 1) + prefix;
    from = token.start + 1;
  }
  return rewritten + selector.slice(from);
}

function spriteRule(rule: CSSRule, prefix: string, mark: string): string {
  if (rule instanceof CSSStyleRule) {
    const selector = splitTopLevel(prefixSelectors(rule.selectorText, prefix), ',')
      .map((branch) => `:is(${branch.trim()})${mark}`).join(',');
    const children = Array.from(rule.cssRules ?? [], (child) => spriteRule(child, prefix, mark)).join('');
    return `${selector}{${rule.style.cssText}${children}}`;
  }
  if (!(rule instanceof CSSGroupingRule) || rule instanceof CSSKeyframesRule) return rule.cssText;
  const text = rule.cssText;
  const prelude = splitTopLevel(text, '{')[0];
  const scoped = /^@scope\b/i.test(prelude) ? prefixSelectors(prelude, prefix) : prelude;
  return `${scoped}{${Array.from(rule.cssRules, (child) => spriteRule(child, prefix, mark)).join('')}}`;
}

function prepareSprite(sprite: Element, url: string, prefix: string): void {
  const spriteUrl = (value: string) => value.startsWith('#') ? `#${prefix}${value.slice(1)}` : loadable(value, url);
  const mark = 'data-fg-sprite';
  for (const script of sprite.querySelectorAll('script')) script.remove();
  for (const el of [sprite, ...sprite.querySelectorAll('*')]) {
    el.setAttribute(mark, prefix);
    for (const attr of Array.from(el.attributes)) {
      if (attr.name === 'id') attr.value = prefix + attr.value;
      else if (attr.localName === 'href') attr.value = spriteUrl(attr.value) ?? attr.value;
      else attr.value = replaceUrls(attr.value, spriteUrl, true);
    }
    if (el.localName !== 'style') continue;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(el.textContent ?? '');
    const css = Array.from(sheet.cssRules, (rule) => spriteRule(rule, prefix, `:where([${mark}="${prefix}"])`)).join('\n');
    el.textContent = replaceUrls(css, spriteUrl, true);
  }
}

/**
 * Gives each of `uses` that draws from another file that file's content, set in `root` out of sight under ids of its
 * own, since a `<use>` draws from no `data:` URL.
 */
async function embedUses(root: Element, page: string, base: string, read: (url: string) => Promise<Blob | undefined>): Promise<void> {
  const files = new Map<string, Element[]>();
  for (const use of root.querySelectorAll('use')) {
    const url = loadable(use.getAttribute('href') ?? use.getAttributeNS(XLINK, 'href') ?? '', base);
    if (!url) continue;
    if (bare(url) === bare(page) && fragment(url)) {
      use.removeAttributeNS(XLINK, 'href');
      use.setAttribute('href', fragment(url));
      continue;
    }
    // The live document draws from no other origin either.
    if (bare(url) !== bare(page) && new URL(url).origin === new URL(page).origin) {
      files.set(bare(url), [...(files.get(bare(url)) ?? []), use]);
    }
  }
  const loaded = await Promise.all(Array.from(files, async ([url, uses]) => [url, uses, await (await read(url))?.text()] as const));
  for (const [i, [url, uses, text]] of loaded.entries()) {
    const file = text && new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (!file || file.localName !== 'svg') continue;
    const prefix = `fg-use-${i}-`;
    const sprite = root.ownerDocument.importNode(file, true);
    prepareSprite(sprite, url, prefix);
    // One naming the file alone draws all of it.
    if (!sprite.id) sprite.id = prefix;
    for (const use of uses) {
      const id = fragment(use.getAttribute('href') ?? use.getAttributeNS(XLINK, 'href') ?? '').slice(1);
      use.removeAttributeNS(XLINK, 'href');
      use.setAttribute('href', `#${id ? prefix + id : sprite.id}`);
    }
    const box = root.ownerDocument.createElement('div');
    box.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    box.append(sprite);
    root.prepend(box);
  }
}

async function decode(img: HTMLImageElement): Promise<void> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      img.decode().catch(() => undefined),
      new Promise<void>((done) => { timeout = setTimeout(done, LOAD_MS); }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

async function chooseImage(img: HTMLImageElement, doc: Document): Promise<ReturnType<typeof selectedImage>> {
  const picture = img.parentElement?.localName === 'picture' ? img.parentElement : null;
  const live = doc.importNode(picture ?? img, true);
  const probe = live instanceof HTMLImageElement ? live : live.querySelector('img')!;
  probe.loading = 'eager';
  await decode(probe);
  return selectedImage(probe);
}

/** Records the source and its density, asking the live document to choose only where it has not already done so. */
async function settleChoices(doc: Document, images: readonly HTMLImageElement[]): Promise<void> {
  const choosing = images.filter((img) => !settledImage(img) && (img.hasAttribute('srcset') || img.matches('picture > source ~ img')));
  await Promise.all(choosing.map(async (img) => {
    const choice = pendingImage(img) ?? await chooseImage(img, doc);
    if (!choice) return;
    if (!choice.whole.complete) await decode(choice.whole);
    const source = imageSource(choice);
    if (source) writeImageSource(img, source);
  }));
}

/**
 * Writes into `root`, a copy taken of a story in the document at `page`, whatever its attributes, inline styles, and
 * sheets name by URL, since an SVG drawn as an image loads nothing. What cannot be read keeps its URL.
 */
export async function embedResources(root: Element, doc: Document): Promise<void> {
  const { URL: page, baseURI: base } = doc;
  const choices = Array.from(root.querySelectorAll('img'));
  await settleChoices(doc, choices);
  const dense = choices.flatMap((img) => {
    const source = settledImage(img);
    return source && source.density !== 1 ? [[img, source] as const] : [];
  });
  const blobs = new Map<string, Promise<Blob | undefined>>();
  const read = (url: string) => {
    const reading = blobs.get(url) ?? load(url);
    blobs.set(url, reading);
    return reading;
  };
  await embedUses(root, page, base, read);
  const wanted = new Map<string, Promise<string | undefined>>();
  const want = (url: string) => {
    const full = loadable(url, base);
    if (full && bare(full) !== bare(page) && !wanted.has(bare(full))) wanted.set(bare(full), read(bare(full)).then((blob) => blob && dataUrlOf(blob)));
    return undefined;
  };
  const urlStyles = ['style', 'fill', 'stroke', 'clip-path', 'mask', 'filter', 'marker-start', 'marker-mid', 'marker-end', 'cursor'];
  const styled = Array.from(root.querySelectorAll(urlStyles.map((name) => `[${name}]`).join(','))).flatMap((el) =>
    urlStyles.flatMap((name) => {
      const css = el.getAttribute(name);
      return css === null ? [] : [[el, name, css] as const];
    }),
  );
  const sheets = Array.from(root.querySelectorAll('style'), (el) => [el, el.textContent ?? ''] as const);
  const images = IMAGES.flatMap(([selector, name]) =>
    Array.from(root.querySelectorAll(selector)).flatMap((el) => {
      const value = el.getAttribute(name);
      return value ? [[el, name, value] as const] : [];
    }),
  );
  for (const [, , css] of styled) replaceUrls(css, want);
  for (const [, css] of sheets) replaceUrls(css, want);
  for (const [, , url] of images) want(url);
  for (const [, source] of dense) want(source.url);
  const embedded = new Map(await Promise.all(Array.from(wanted, async ([url, data]) => [url, await data] as const)));
  const embed = (url: string) => {
    const full = loadable(url, base);
    if (!full) return undefined;
    // A reference to something in the page, which the copy holds too.
    if (bare(full) === bare(page) && fragment(full)) return fragment(full);
    const data = embedded.get(bare(full));
    return data && data + fragment(full);
  };
  for (const [el, name, css] of styled) {
    const by = replaceUrls(css, embed);
    if (by !== css) el.setAttribute(name, by);
  }
  for (const [el, css] of sheets) el.textContent = replaceUrls(css, embed);
  for (const [img, source] of dense) {
    const url = embed(source.url);
    if (url) writeImageSource(img, { ...source, url });
  }
  for (const [el, name, url] of images) {
    const by = embed(url);
    if (by) el.setAttribute(name, by);
  }
}
