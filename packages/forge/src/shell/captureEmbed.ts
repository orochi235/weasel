import { closeOf, cssTokens } from '@weasel-js/svg';
import { cssUnescape } from '@weasel-js/registry';

/** `css` with each `url()` in it that `replace` answers for written as the answer. */
export function replaceUrls(css: string, replace: (url: string) => string | undefined): string {
  // Read token by token only where there is one to load, since embedded data is long.
  if (!/url\(\s*["']?(?!["']?(?:data:|#))/i.test(css)) return css;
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

/**
 * Gives each of `uses` that draws from another file that file's content, set in `root` out of sight under ids of its
 * own, since a `<use>` draws from no `data:` URL.
 */
async function embedUses(root: Element, base: string, read: (url: string) => Promise<Blob | undefined>): Promise<void> {
  const files = new Map<string, Element[]>();
  for (const use of root.querySelectorAll('use')) {
    const url = loadable(use.getAttribute('href') ?? use.getAttributeNS(XLINK, 'href') ?? '', base);
    // The live document draws from no other origin either.
    if (url && new URL(url).origin === new URL(base).origin) files.set(bare(url), [...(files.get(bare(url)) ?? []), use]);
  }
  const loaded = await Promise.all(Array.from(files, async ([url, uses]) => [uses, await (await read(url))?.text()] as const));
  for (const [i, [uses, text]] of loaded.entries()) {
    const file = text && new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (!file || file.localName !== 'svg') continue;
    const prefix = `fg-use-${i}-`;
    const sprite = root.ownerDocument.importNode(file, true);
    for (const script of sprite.querySelectorAll('script')) script.remove();
    for (const el of [sprite, ...sprite.querySelectorAll('*')]) {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name === 'id') attr.value = prefix + attr.value;
        else if (attr.localName === 'href' && attr.value.startsWith('#')) attr.value = `#${prefix}${attr.value.slice(1)}`;
        else attr.value = attr.value.replace(/(url\(\s*["']?#)/gi, `$1${prefix}`);
      }
    }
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

/** Has each image in `root` still holding a set choose from it as `doc`'s window would, and name its choice alone. */
async function settleChoices(root: Element, doc: Document): Promise<void> {
  const choosing = Array.from(root.querySelectorAll('img')).filter((img) => img.hasAttribute('srcset') || img.matches('picture > source ~ img'));
  await Promise.all(
    choosing.map(async (img) => {
      const picture = img.parentElement?.localName === 'picture' ? img.parentElement : null;
      const live = doc.importNode(picture ?? img, true);
      const probe = live instanceof HTMLImageElement ? live : live.querySelector('img')!;
      probe.loading = 'eager';
      await Promise.race([probe.decode().catch(() => undefined), new Promise((done) => setTimeout(done, LOAD_MS))]);
      if (!probe.currentSrc) return;
      for (const name of ['srcset', 'sizes', 'loading']) img.removeAttribute(name);
      for (const source of Array.from(picture?.querySelectorAll(':scope > source') ?? [])) source.remove();
      img.setAttribute('src', probe.currentSrc);
    }),
  );
}

/**
 * Writes into `root`, a copy taken of a story in the document at `page`, whatever its attributes, inline styles, and
 * sheets name by URL, since an SVG drawn as an image loads nothing. What cannot be read keeps its URL.
 */
export async function embedResources(root: Element, doc: Document): Promise<void> {
  const { URL: page, baseURI: base } = doc;
  await settleChoices(root, doc);
  const blobs = new Map<string, Promise<Blob | undefined>>();
  const read = (url: string) => {
    const reading = blobs.get(url) ?? load(url);
    blobs.set(url, reading);
    return reading;
  };
  const wanted = new Map<string, Promise<string | undefined>>();
  const want = (url: string) => {
    const full = loadable(url, base);
    if (full && bare(full) !== bare(page) && !wanted.has(bare(full))) wanted.set(bare(full), read(bare(full)).then((blob) => blob && dataUrlOf(blob)));
    return undefined;
  };
  const styled = Array.from(root.querySelectorAll('[style]'), (el) => [el, el.getAttribute('style')!] as const);
  const sheets = Array.from(root.querySelectorAll('style'), (el) => [el, el.textContent ?? ''] as const);
  const images = IMAGES.flatMap(([selector, name]) =>
    Array.from(root.querySelectorAll(selector)).flatMap((el) => {
      const value = el.getAttribute(name);
      return value ? [[el, name, value] as const] : [];
    }),
  );
  for (const [, css] of [...styled, ...sheets]) replaceUrls(css, want);
  for (const [, , url] of images) want(url);
  const [found] = await Promise.all([
    Promise.all(Array.from(wanted, async ([url, data]) => [url, await data] as const)),
    embedUses(root, base, read),
  ]);
  const embedded = new Map(found);
  const embed = (url: string) => {
    const full = loadable(url, base);
    if (!full) return undefined;
    // A reference to something in the page, which the copy holds too.
    if (bare(full) === bare(page) && fragment(full)) return fragment(full);
    const data = embedded.get(bare(full));
    return data && data + fragment(full);
  };
  for (const [el, css] of styled) {
    const by = replaceUrls(css, embed);
    if (by !== css) el.setAttribute('style', by);
  }
  for (const [el, css] of sheets) el.textContent = replaceUrls(css, embed);
  for (const [el, name, url] of images) {
    const by = embed(url);
    if (by) el.setAttribute(name, by);
  }
}
