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

const LOOK = [
  'outline-style', 'outline-width', 'outline-color', 'box-shadow', 'background-color', 'color', 'stroke', 'stroke-width', 'fill',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
];

/** How `part` is drawn. */
const lookOf = (part: Element) => {
  const style = getComputedStyle(part);
  return LOOK.map((p) => style.getPropertyValue(p)).join(' ');
};

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** `part`'s box with a few pixels around it, and its outline where that reaches further. */
function boxOf(part: Element): Box {
  const { left, top, right, bottom } = part.getBoundingClientRect();
  const style = getComputedStyle(part);
  const outline = (Number.parseFloat(style.outlineWidth) || 0) + (Number.parseFloat(style.outlineOffset) || 0);
  const reach = Math.max(4, outline);
  return { left: left - reach, top: top - reach, right: right + reach, bottom: bottom + reach };
}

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

/** A picture of what is drawn over `box`. */
async function shotOf(box: Box, browser: Browser): Promise<string> {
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

/** Every animation that can change how `el` is drawn where a ring would be: its own, its pseudo-elements' and its
 * descendants', and its parent's. */
const animationsOf = (el: Element) => [...el.getAnimations({ subtree: true }), ...(el.parentElement?.getAnimations() ?? [])];

/** What comparing a stop focused and not found: a visible difference, none, or that one of the two could not be seen. */
type Ring = 'ringed' | 'bare' | 'uncompared';

/** Whether focus is where the comparison put it, with the stop `el` still in the page. */
const holds = (focused: HTMLElement, el: HTMLElement) => document.activeElement === focused && el.isConnected;

/** Focuses `to`, leaving the page where Tab scrolled it, and waits for the stop `el`'s ring to finish fading in or out. */
async function moveTo(to: HTMLElement, el: HTMLElement): Promise<boolean> {
  to.focus({ preventScroll: true });
  await finishing(animationsOf(el));
  return holds(to, el);
}

/** `box` pictured with `focused` focused; null where focus would not go there or, as a trap redirecting late does, left. */
async function pictureWith(focused: HTMLElement, el: HTMLElement, box: Box, browser: Browser): Promise<string | null> {
  if (!(await moveTo(focused, el))) return null;
  const shot = await shotOf(box, browser);
  return holds(focused, el) ? shot : null;
}

/**
 * Compares pictures of the stop `el` focused and with focus on `away`, then focuses it again. A ring may be painted on
 * the stop's parent or first child, so either is in the picture when its styles change with focus. Styles alone prove
 * nothing: a transparent outline changes them.
 */
async function compareWith(el: HTMLElement, away: HTMLElement, browser: Browser): Promise<Ring> {
  await finishing(animationsOf(el));
  const parts = [el, el.parentElement, el.firstElementChild]
    .filter((part) => part !== null)
    .map((part) => ({ part, look: lookOf(part), box: boxOf(part) }));
  let ring: Ring = 'uncompared';
  if (await moveTo(away, el)) {
    const box = union(parts.filter(({ part, look }) => part === el || lookOf(part) !== look).map((p) => p.box));
    const focused = await pictureWith(el, el, box, browser);
    const unfocused = focused === null ? null : await pictureWith(away, el, box, browser);
    if (unfocused !== null) ring = focused === unfocused ? 'bare' : 'ringed';
  }
  await moveTo(el, el);
  return ring;
}

/** `compareWith` a probe beside the stop, which is inside whatever keeps focus or closes when it leaves. */
async function compareBeside(el: HTMLElement, browser: Browser): Promise<Ring> {
  const probe = document.createElement('span');
  probe.tabIndex = -1;
  // Unseen, or the probe's own ring would be in the unfocused picture.
  Object.assign(probe.style, { position: 'fixed', width: '0', height: '0', overflow: 'hidden', opacity: '0' });
  el.after(probe);
  try {
    return await compareWith(el, probe, browser);
  } finally {
    probe.remove();
  }
}

/** A stop in the host is compared with focus on `start`, and beside itself where a trap keeps focus from going there. A
 * stop portaled out of it is only compared beside itself, since focus leaving a popover or menu can close it. */
async function testRing(el: HTMLElement, host: HTMLElement, start: HTMLElement, browser: Browser): Promise<Ring> {
  const ring = host.contains(el) ? await compareWith(el, start, browser) : 'uncompared';
  return ring === 'uncompared' && holds(el, el) ? compareBeside(el, browser) : ring;
}

/**
 * Tabs through `host` from just before it, as a keyboard does, and returns a line for each element Tab reached that is
 * drawn the same focused as not, a stop the story portaled outside `host` included, and one for each that could not be
 * compared. A stop that lost focus for good while it was compared ends the walk, which a line says too. Throws when Tab
 * is still finding new stops after `max` of them, since the stops past the cap would go unchecked.
 */
export async function unringed(host: HTMLElement, browser: Browser, max = 40): Promise<string[]> {
  const start = document.createElement('button');
  start.textContent = 'start';
  // Unseen, or its own ring would be in the unfocused picture of a stop beside it.
  start.style.opacity = '0';
  host.before(start);
  // A caret blinks: a field would differ between two pictures with no ring at all.
  const still = document.createElement('style');
  still.textContent = '* { caret-color: transparent !important; }';
  document.head.append(still);
  const out: string[] = [];
  const reached = new Set<Element>();
  try {
    start.focus({ preventScroll: true });
    for (;;) {
      await browser.userEvent.keyboard('{Tab}');
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body || el === start || reached.has(el)) break;
      if (reached.size === max) throw new Error(`unringed: Tab reached more than ${max} stops; the rest go unchecked unless max is raised`);
      reached.add(el);
      const name = shown(el);
      const ring = await testRing(el, host, start, browser);
      if (ring === 'bare') out.push(name);
      if (ring === 'uncompared') out.push(`${name} could not be compared focused and not`);
      if (!holds(el, el)) {
        out.push(`the walk ended early: ${name} did not keep focus, so the stops after it went unchecked`);
        break;
      }
    }
  } finally {
    (document.activeElement as HTMLElement | null)?.blur();
    start.remove();
    still.remove();
  }
  return out;
}
