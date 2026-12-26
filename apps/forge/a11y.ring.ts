/**
 * What the sweep needs from `vitest/browser`, which only a browser test file may import: each shard's
 * file passes its `page` and `userEvent` in.
 */
export interface Browser {
  page: { screenshot(options: { element: Element; save: false }): Promise<string> };
  userEvent: { keyboard(text: string): Promise<unknown> };
}

/**
 * Waits out each of `animations` that will finish on its own: running at a nonzero rate, finite, and on the document's
 * clock. A paused, idle or stopped one, or one driven by scrolling, would never settle the wait.
 */
export const finishing = (animations: readonly Animation[]) =>
  Promise.all(
    animations
      .filter((a) => a.playState === 'running' && a.playbackRate !== 0 && a.timeline === document.timeline)
      .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
      .map((a) => a.finished.catch(() => {})),
  );

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

/** Every property a focus indicator can be drawn with. */
const LOOK = [
  'outline-style', 'outline-width', 'outline-color', 'outline-offset', 'box-shadow', 'background-color', 'background-image',
  'color', 'stroke', 'stroke-width', 'fill', 'opacity', 'visibility', 'display', 'content', 'transform', 'filter',
  'text-decoration-line', 'text-decoration-style', 'text-decoration-color',
  ...SIDES.flatMap((side) => [`border-${side}-color`, `border-${side}-width`, `border-${side}-style`]),
];

const PSEUDOS = [null, '::before', '::after'] as const;

/** An element, or one of its pseudo-elements, that may draw a ring, and how many ancestors out from the stop it is: 0 for
 * the stop and what it holds. */
interface Part {
  el: Element;
  pseudo: (typeof PSEUDOS)[number];
  depth: number;
}

/** How `part` is drawn. A pseudo-element with no content draws nothing, whatever its other properties compute to. */
const lookOf = ({ el, pseudo }: Pick<Part, 'el' | 'pseudo'>) => {
  const style = getComputedStyle(el, pseudo);
  if (pseudo && ['none', 'normal', ''].includes(style.getPropertyValue('content'))) return 'absent';
  return LOOK.map((p) => style.getPropertyValue(p)).join(' ');
};

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const px = (value: string) => Number.parseFloat(value) || 0;

/** As far as a shadow list can reach past its box: for each shadow, every length it names added up, which that shadow
 * does not exceed; the furthest of them. */
const shadowReach = (shadows: string) =>
  Math.max(
    0,
    ...shadows.split(/,(?![^(]*\))/).map((shadow) => [...shadow.matchAll(/(-?[\d.]+)px/g)].reduce((sum, m) => sum + Math.abs(Number(m[1])), 0)),
  );

/** The box `part` can paint in: its element's box with a few pixels, its outline and its shadow around it, and for a
 * pseudo-element its inset and any size past the element too. Null where that cannot be told from the element: a
 * pseudo-element placed against the viewport or another ancestor. */
function reachOf({ el, pseudo }: Pick<Part, 'el' | 'pseudo'>): Box | null {
  const style = getComputedStyle(el, pseudo);
  const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
  let reach = Math.max(4, px(style.outlineWidth) + Math.max(0, px(style.outlineOffset)), shadowReach(style.boxShadow));
  if (pseudo) {
    const placed = style.position === 'absolute' || style.position === 'fixed';
    if (style.position === 'fixed' || (placed && getComputedStyle(el).position === 'static')) return null;
    reach += Math.max(0, ...SIDES.map((side) => -px(style.getPropertyValue(side))));
    reach += Math.max(0, px(style.width) - width, px(style.height) - height);
  }
  return { left: left - reach, top: top - reach, right: right + reach, bottom: bottom + reach };
}

const VIEWPORT = (): Box => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight });

const union = (boxes: readonly Box[]): Box => ({
  left: Math.min(...boxes.map((b) => b.left)),
  top: Math.min(...boxes.map((b) => b.top)),
  right: Math.max(...boxes.map((b) => b.right)),
  bottom: Math.max(...boxes.map((b) => b.bottom)),
});

const shown = (el: Element) => {
  const name = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '';
  return `<${el.tagName.toLowerCase()}${el.getAttribute('role') ? ` role=${el.getAttribute('role')}` : ''}> "${name}"`;
};

/** A picture of what is drawn over `whole`, as far as it lies in the viewport: Playwright pictured a frame reaching past
 * it as the same blank image, focused or not. */
async function shotOf(whole: Box, browser: Browser): Promise<string> {
  const box = { left: Math.max(0, whole.left), top: Math.max(0, whole.top), right: Math.min(innerWidth, whole.right), bottom: Math.min(innerHeight, whole.bottom) };
  const frame = document.createElement('div');
  Object.assign(frame.style, {
    position: 'fixed', pointerEvents: 'none', left: `${box.left}px`, top: `${box.top}px`,
    width: `${box.right - box.left}px`, height: `${box.bottom - box.top}px`,
  });
  document.body.append(frame);
  try {
    return await browser.page.screenshot({ element: frame, save: false });
  } finally {
    frame.remove();
  }
}

/** What comparing a stop focused and not found: a ring, none, or that one of the two could not be seen alike twice. */
type Ring = 'ringed' | 'bare' | 'uncompared';

/** Whether focus is where the comparison put it, with the stop `el` still in the page. */
const holds = (focused: HTMLElement, el: HTMLElement) => document.activeElement === focused && el.isConnected;

/**
 * The portal's root the stop `el` is drawn in: its topmost ancestor below `host`, or below the body for a stop portaled
 * out of the host. Forge portals weasel's overlays into the host, so a menu there is a root of its own beside the
 * story's tree, as one portaled to the body is.
 */
function rootOf(el: HTMLElement, host: HTMLElement): HTMLElement {
  const container = host.contains(el) && el !== host ? host : document.body;
  let at = el;
  while (at.parentElement && at.parentElement !== container) at = at.parentElement;
  return at;
}

/** Every animation that can change a picture of `root`: its own and its descendants', and the page's, since a tooltip or
 * a popover the focus brings fades in elsewhere. */
const animationsOf = (root: HTMLElement) => [...root.getAnimations({ subtree: true }), ...(document.getAnimations?.() ?? [])];

/** Focuses `to`, leaving the page where Tab scrolled it, and waits for what the focus started to finish fading. */
async function moveTo(to: HTMLElement, el: HTMLElement, root: HTMLElement): Promise<boolean> {
  to.focus({ preventScroll: true });
  // A task first, for React to commit what the focus changed: a tooltip mounts there, and its fade starts after.
  await new Promise((resolve) => setTimeout(resolve, 0));
  await finishing(animationsOf(root));
  return holds(to, el);
}

/**
 * `box` pictured with `focused` focused, and every overlay that was not on the page among `unfocused` hidden: a tooltip
 * the focus brings is not a ring, and it mounts and slides in on a clock of its own. Null where focus would not go there
 * or, as a trap redirecting late does, left.
 */
async function pictureWith(
  focused: HTMLElement, el: HTMLElement, root: HTMLElement, box: Box, unfocused: ReadonlySet<Element>, browser: Browser,
): Promise<string | null> {
  if (!(await moveTo(focused, el, root))) return null;
  const hidden = overlays(unfocused).map((overlay) => {
    const was = [overlay.style.getPropertyValue('visibility'), overlay.style.getPropertyPriority('visibility')] as const;
    overlay.style.setProperty('visibility', 'hidden', 'important');
    return () => overlay.style.setProperty('visibility', ...was);
  });
  let shot: string;
  try {
    shot = await shotOf(box, browser);
  } finally {
    for (const show of hidden) show();
  }
  return holds(focused, el) ? shot : null;
}

/** What may draw the stop `el`'s ring: it, everything inside it, and each ancestor up to `root`, each with its
 * pseudo-elements. */
function partsOf(el: HTMLElement, root: HTMLElement): Part[] {
  const ancestors: Element[] = [];
  for (let at = el; at !== root && at.parentElement; at = at.parentElement) ancestors.push(at.parentElement);
  const near = [el, ...el.querySelectorAll('*')].map((part) => ({ part, depth: 0 }));
  return [...near, ...ancestors.map((part, i) => ({ part, depth: i + 1 }))].flatMap(({ part, depth }) =>
    PSEUDOS.map((pseudo) => ({ el: part, pseudo, depth })),
  );
}

const looksOf = (parts: readonly Part[]) => parts.map((part) => (part.el.isConnected ? lookOf(part) : null));

/** Each of `present` that was not among `before`, with the outermost of the new elements it lies in. */
function mountedIn(present: Iterable<Element>, before: ReadonlySet<Element>): { el: Element; top: Element }[] {
  const mounted = [...present].filter((el) => !before.has(el));
  const fresh = new Set(mounted);
  return mounted.map((el) => {
    let top = el;
    while (top.parentElement && fresh.has(top.parentElement)) top = top.parentElement;
    return { el, top };
  });
}

/** Each of `present` that was not among `before`, mounted on focus, and holds no text: a ring drawn as an element of
 * its own, as a badge's focus path is. Text appearing on focus, a tooltip or an overlay, is not a ring. */
const decorations = (present: Iterable<Element>, before: ReadonlySet<Element>): Element[] =>
  mountedIn(present, before).filter(({ top }) => top.textContent?.trim() === '').map(({ el }) => el);

/** The outermost of each run of elements on the page now that were not among `before` and that hold text: a tooltip,
 * a popover or a live message the focus brought. */
const overlays = (before: ReadonlySet<Element>): HTMLElement[] =>
  mountedIn(document.body.querySelectorAll('*'), before)
    .filter(({ el, top }) => el === top && el instanceof HTMLElement && el.textContent?.trim() !== '')
    .map(({ el }) => el as HTMLElement);

/** Holds every running animation in the page still; the returned function lets them run again. */
function holdStill(): () => void {
  const held = (document.getAnimations?.() ?? []).filter((a) => a.playState === 'running');
  for (const a of held) a.pause();
  return () => {
    for (const a of held) if (a.playState === 'paused') a.play();
  };
}

/**
 * Pictures `crop` with the stop `el` focused, with focus on `away`, and focused again. The two focused pictures differing
 * means the area moves by itself: it is pictured again with the page's animations held still, and still differing, the
 * stop could not be compared there.
 */
async function picturesDiffer(
  el: HTMLElement, away: HTMLElement, root: HTMLElement, crop: () => Box, unfocused: ReadonlySet<Element>, browser: Browser,
): Promise<Ring> {
  for (const hold of [false, true]) {
    const release = hold ? holdStill() : () => {};
    try {
      if (!(await moveTo(el, el, root))) return 'uncompared';
      const box = crop();
      const focused = await pictureWith(el, el, root, box, unfocused, browser);
      const bare = focused === null ? null : await pictureWith(away, el, root, box, unfocused, browser);
      const again = bare === null ? null : await pictureWith(el, el, root, box, unfocused, browser);
      if (again === null) return 'uncompared';
      if (again === focused) return focused === bare ? 'bare' : 'ringed';
    } finally {
      release();
    }
  }
  return 'uncompared';
}

/** The box `parts` paint in, or the viewport where one of them can paint past what its element tells. */
const cropOf = (parts: readonly Pick<Part, 'el' | 'pseudo'>[]): Box => {
  const reaches = parts.map(reachOf);
  return reaches.includes(null) ? VIEWPORT() : union(reaches as Box[]);
};

/**
 * Pictures where `owners`, the parts drawn differently focused, and the decorations mounted in `root` since
 * `unfocused`, the page's elements with focus away, paint,
 * nearest the stop first: the stop and the decorations, then out one owning ancestor at a time. A ring shown at any of
 * them is the stop's. Nearer first, so an ancestor that lights up as focus enters it, a trial or a panel, does not put
 * the story's own motion into the stop's picture unless nothing nearer draws a ring.
 */
async function ringOf(
  el: HTMLElement,
  away: HTMLElement,
  root: HTMLElement,
  { owners, decorated, unfocused }: { owners: readonly Part[]; decorated: boolean; unfocused: ReadonlySet<Element> },
  browser: Browser,
): Promise<Ring> {
  const depths = [...new Set([0, ...owners.map((o) => o.depth)])].sort((x, y) => x - y);
  // Read when pictured, focused: a decoration may be a new element each time it mounts.
  const mounted = () => decorations(root.querySelectorAll('*'), unfocused).map((d) => ({ el: d, pseudo: null }));
  let moving = false;
  for (const depth of depths) {
    const within = owners.filter((o) => o.depth <= depth);
    if (within.length === 0 && !decorated) continue;
    const ring = await picturesDiffer(el, away, root, () => cropOf([...within, ...mounted()]), unfocused, browser);
    if (ring === 'ringed') return ring;
    if (ring === 'uncompared') moving = true;
  }
  return moving ? 'uncompared' : 'bare';
}

/**
 * Compares the stop `el` focused and with focus on `away`, then focuses it again. A stop is ringed only where a part
 * that may draw its ring is drawn differently focused (or a text-free decoration mounts on focus) and the pictures of
 * those parts differ too. A style change alone proves nothing, since a transparent outline is one, and a pixel change
 * alone proves nothing, since selected text, an animation or a tooltip is one.
 */
async function compareWith(el: HTMLElement, away: HTMLElement, root: HTMLElement, browser: Browser): Promise<Ring> {
  await finishing(animationsOf(root));
  const parts = partsOf(el, root);
  const lit = looksOf(parts);
  const litElements = new Set(root.querySelectorAll('*'));
  let ring: Ring = 'uncompared';
  if (await moveTo(away, el, root)) {
    // The whole page's: an overlay the focus brings may mount outside the stop's root.
    const unfocused = new Set(document.body.querySelectorAll('*'));
    const unlit = looksOf(parts);
    const owners = parts.filter((_, i) => lit[i] !== null && unlit[i] !== null && lit[i] !== unlit[i]);
    const decorated = decorations(litElements, unfocused).length > 0;
    ring = owners.length === 0 && !decorated ? 'bare' : await ringOf(el, away, root, { owners, decorated, unfocused }, browser);
  }
  await moveTo(el, el, root);
  return ring;
}

/**
 * `compareWith` a probe beside the stop, which is inside whatever keeps focus or closes when it leaves. Where the stop
 * looks the same, the probe moves out past each ancestor in turn, so an ancestor drawing a ring while focus is within
 * it loses focus; never past `root`, so a popover stays open. It stops at a ring, or where focus is refused, the nearer
 * verdict standing.
 */
async function compareBeside(el: HTMLElement, root: HTMLElement, browser: Browser): Promise<Ring> {
  let ring: Ring = 'uncompared';
  for (let anchor = el; ; anchor = anchor.parentElement!) {
    const probe = document.createElement('span');
    probe.tabIndex = -1;
    // Unseen, or the probe's own ring would be in the unfocused picture.
    Object.assign(probe.style, { position: 'fixed', width: '0', height: '0', overflow: 'hidden', opacity: '0' });
    anchor.after(probe);
    let found: Ring;
    try {
      found = await compareWith(el, probe, root, browser);
    } finally {
      probe.remove();
    }
    if (found === 'uncompared') return ring;
    ring = found;
    if (ring === 'ringed' || anchor === root || anchor.parentElement === root || !anchor.parentElement) return ring;
  }
}

/** A stop in the host is compared with focus on `start`, and beside itself where a trap keeps focus from going there. A
 * stop portaled out of it, or met before the sweep moved focus at all, is only compared beside itself, since focus
 * leaving a popover or menu can close it. */
async function testRing(el: HTMLElement, host: HTMLElement, start: HTMLElement, browser: Browser, besideOnly: boolean): Promise<Ring> {
  const root = rootOf(el, host);
  const ring = !besideOnly && host.contains(el) ? await compareWith(el, start, root, browser) : 'uncompared';
  return ring === 'uncompared' && holds(el, el) ? compareBeside(el, root, browser) : ring;
}

/** How many times Tab is pressed on a stop that keeps focus, as an editor committing on Tab does, before the walk ends. */
const TAB_TRIES = 3;

const TABBABLE = 'a[href], area[href], button, input, select, textarea, iframe, summary, [tabindex], [contenteditable]';

/** Whether `el` is a Tab stop: focusable by Tab, not disabled, and drawn. */
function isStop(el: Element): boolean {
  if (!(el instanceof HTMLElement || el instanceof SVGElement) || el.tabIndex < 0) return false;
  if ((el as HTMLButtonElement).disabled === true || el.closest('[inert]')) return false;
  return el.checkVisibility?.() ?? true;
}

/**
 * Whether `el` is the one Tab stop of the dialog it sits in. A modal dialog keeps Tab inside it, so there Tab coming
 * back to the same stop is the order wrapping, not a control taking the key. Any dialog counts, since one that does not
 * hold Tab lets it leave, and a contained modal (ui's ContainedModal) cycles Tab without `aria-modal`.
 */
function onlyStopOfModal(el: Element): boolean {
  const modal = el.closest('[aria-modal="true"], dialog[open], [role="dialog"], [role="alertdialog"]');
  if (!modal) return false;
  return [...modal.querySelectorAll(TABBABLE)].filter(isStop).every((stop) => stop === el);
}

/**
 * Tabs through `host` as a keyboard does and returns a line for each element Tab reached that draws no ring, a stop the
 * story portaled outside `host` included, and one for each that could not be compared. Where the story left focus on
 * one of its stops, as a play function opening a menu does, the walk starts there; then it starts again from just
 * before the host. A stop that lost focus for good while it was compared, or kept it through `TAB_TRIES` presses, ends
 * its walk, which a line says too, unless it is the one stop of a dialog, where Tab keeping it is the order wrapping. Throws when Tab is still finding new stops after `max` of them, since the stops past
 * the cap would go unchecked.
 */
export async function unringed(host: HTMLElement, browser: Browser, max = 40): Promise<string[]> {
  const left = document.activeElement;
  const start = document.createElement('button');
  start.textContent = 'start';
  // Unseen, or its own ring would be in the unfocused picture of a stop beside it; fixed, so the story's layout keeps
  // the room it had.
  Object.assign(start.style, { position: 'fixed', left: '0', top: '0', opacity: '0' });
  host.before(start);
  // A caret blinks: a field would differ between two pictures with no ring at all.
  const still = document.createElement('style');
  still.textContent = '* { caret-color: transparent !important; }';
  document.head.append(still);
  const out: string[] = [];
  const reached = new Set<Element>();
  const tab = async () => {
    await browser.userEvent.keyboard('{Tab}');
    return document.activeElement as HTMLElement | null;
  };
  /** Judges `from`, then each stop Tab reaches after it, until Tab leaves the page or comes back to a stop judged. */
  const walk = async (from: HTMLElement | null, besideOnly: boolean) => {
    for (let el = from; el && el !== document.body && el !== start && !reached.has(el); ) {
      if (reached.size === max) throw new Error(`unringed: Tab reached more than ${max} stops; the rest go unchecked unless max is raised`);
      reached.add(el);
      const name = shown(el);
      const ring = await testRing(el, host, start, browser, besideOnly);
      if (ring === 'bare') out.push(name);
      if (ring === 'uncompared') out.push(`${name} could not be compared focused and not`);
      if (!holds(el, el)) {
        out.push(`the walk ended early: ${name} did not keep focus, so the stops after it went unchecked`);
        return;
      }
      // A control may take a Tab for itself, committing an edit, and let the next one go.
      let next = await tab();
      for (let presses = 1; next === el && presses < TAB_TRIES; presses += 1) next = await tab();
      if (next === el && onlyStopOfModal(el)) return;
      if (next === el) {
        out.push(`the walk ended early: ${name} kept focus through ${TAB_TRIES} presses of Tab, so the stops after it went unchecked`);
        return;
      }
      el = next;
    }
  };
  try {
    if (left instanceof HTMLElement && left !== document.body && left.isConnected) await walk(left, true);
    start.focus({ preventScroll: true });
    await walk(await tab(), false);
  } finally {
    (document.activeElement as HTMLElement | null)?.blur();
    start.remove();
    still.remove();
  }
  return out;
}
