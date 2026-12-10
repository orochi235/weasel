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

/** How `el`, its parent and its first child are drawn: a ring may be painted on any of the three. */
const lookOf = (el: Element) =>
  [el, el.parentElement, el.firstElementChild]
    .map((part) => (part ? LOOK.map((p) => getComputedStyle(part).getPropertyValue(p)).join(' ') : ''))
    .join(' | ');

const shown = (el: Element) => {
  const name = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '';
  return `<${el.tagName.toLowerCase()}${el.getAttribute('role') ? ` role=${el.getAttribute('role')}` : ''}> "${name}"`;
};

/** A picture of what is drawn over `el`'s box and a few pixels around it, where a ring would be. */
async function shotOf(el: Element, browser: Browser): Promise<string> {
  const box = el.getBoundingClientRect();
  const frame = document.createElement('div');
  Object.assign(frame.style, {
    position: 'fixed', pointerEvents: 'none', left: `${box.left - 4}px`, top: `${box.top - 4}px`,
    width: `${box.width + 8}px`, height: `${box.height + 8}px`,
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

/**
 * Moves focus from the stop `el` to `away` and back, leaving the page where Tab scrolled it, and says whether `el` is
 * drawn differently focused: by the styles `lookOf` reads, and failing that by its pixels. Each picture is taken once a
 * ring fading in or out has settled. A modal that keeps focus leaves nothing to compare against and counts as ringed.
 */
async function testRing(el: HTMLElement, away: HTMLElement, browser: Browser): Promise<boolean> {
  const focus = async (to: HTMLElement) => {
    to.focus({ preventScroll: true });
    await finishing(animationsOf(el));
  };
  await finishing(animationsOf(el));
  const look = lookOf(el);
  await focus(away);
  if (document.activeElement !== away) {
    await focus(el);
    return true;
  }
  const differs = lookOf(el) !== look;
  await focus(el);
  if (differs) return true;
  const focused = await shotOf(el, browser);
  await focus(away);
  const unfocused = await shotOf(el, browser);
  await focus(el);
  return focused !== unfocused;
}

/**
 * `testRing` for a stop in a portal outside the story host, judged against a probe beside it, since focus leaving a
 * popover or menu can close it and end the sweep. The probe goes once judged.
 */
async function testPortalRing(el: HTMLElement, browser: Browser): Promise<boolean> {
  const probe = document.createElement('span');
  probe.tabIndex = -1;
  Object.assign(probe.style, { position: 'fixed', width: '0', height: '0', overflow: 'hidden' });
  el.after(probe);
  try {
    return await testRing(el, probe, browser);
  } finally {
    probe.remove();
  }
}

/**
 * Tabs through `host` from just before it, as a keyboard does, and returns each element Tab reached that is drawn
 * the same focused as not (`testRing`), a stop the story portaled outside `host` included. Throws when Tab is still finding new stops after `max` of them, since the
 * stops past the cap would go unchecked.
 */
export async function unringed(host: HTMLElement, browser: Browser, max = 40): Promise<string[]> {
  const start = document.createElement('button');
  start.textContent = 'start';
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
      if (!(await (host.contains(el) ? testRing(el, start, browser) : testPortalRing(el, browser)))) out.push(shown(el));
    }
  } finally {
    (document.activeElement as HTMLElement | null)?.blur();
    start.remove();
    still.remove();
  }
  return out;
}
