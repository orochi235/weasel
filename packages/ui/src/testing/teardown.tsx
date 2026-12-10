import type { ComponentType } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grownSince, installLeakProbe, type LeakProbe, type Live } from '@weasel-js/react/testing/leakProbe';
import { domResidue } from '@weasel-js/react/testing/domResidue';
import { actSettled } from '@weasel-js/react/testing/renderSettled';
import { storiesOf } from './composeStory';
import { withIcons } from './withIcons';

// The teardown harness the `teardown*.test.tsx` files share. Each mounts what it is given, pokes it, unmounts it and
// flushes, twice: the first pass lets a module install what it keeps for good, and the second must leave no more
// registered, and no more DOM, than it found. The stories are split across files so the suite runs them side by side.

/** Stories left out, by `file#Export`, each with the reason. */
const SKIP: Record<string, string> = {
  './Slider/Slider.stories.tsx#Playground': "calls forge's useArgs, which only forge's frame provides",
};

/** Every story in `modules`, an `import.meta.glob` of story files, as a case named `file#Export`. */
export async function storyCases(modules: Record<string, () => Promise<unknown>>): Promise<[string, ComponentType][]> {
  const cases: [string, ComponentType][] = [];
  for (const [file, load] of Object.entries(modules)) {
    for (const [name, story] of storiesOf((await load()) as Record<string, unknown>)) {
      if (!SKIP[`${file}#${name}`]) cases.push([`${file}#${name}`, story]);
    }
  }
  return cases;
}

const INTERACTIVE = 'button, [role="button"], input, select, textarea, [tabindex], [role="slider"], [role="tab"], canvas, svg';

/** Hover, focus, press and drag the first few things a person could reach in each of `tops`, the elements a story
 *  rendered at its top: in its container and in the portals its mount added to the body. */
function poke(tops: readonly Element[]): void {
  for (const top of tops) {
    const targets = [...new Set([top, ...top.querySelectorAll(INTERACTIVE)])]
      .filter((el): el is HTMLElement => el instanceof HTMLElement || el instanceof SVGElement)
      .slice(0, 4);
    for (const el of targets) if (el.isConnected) pokeOne(el);
  }
}

function pokeOne(el: HTMLElement): void {
  act(() => {
    const at = { clientX: 4, clientY: 4, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 };
    fireEvent.pointerOver(el, at);
    fireEvent.pointerEnter(el, at);
    fireEvent.mouseOver(el, at);
    fireEvent.pointerMove(el, at);
    el.focus?.();
    fireEvent.keyDown(el, { key: 'ArrowDown' });
    fireEvent.keyUp(el, { key: 'ArrowDown' });
    fireEvent.pointerDown(el, at);
    fireEvent.mouseDown(el, at);
    fireEvent.pointerMove(el, { ...at, clientX: 24, clientY: 18 });
    fireEvent.pointerMove(el.ownerDocument, { ...at, clientX: 40, clientY: 30 });
    fireEvent.pointerUp(el, { ...at, buttons: 0 });
    fireEvent.mouseUp(el, { ...at, buttons: 0 });
    fireEvent.click(el, at);
  });
}

/** A probe installed for the file: before its first test, and put back after its last. */
function fileProbe(): () => LeakProbe {
  let probe: LeakProbe | null = null;
  beforeAll(() => {
    probe = installLeakProbe();
  });
  afterAll(() => probe?.restore());
  return () => {
    if (!probe) throw new Error('fileProbe: read before the file’s tests started');
    return probe;
  };
}

/** Mounts `Story`, pokes it and what its mount portals to the body, unmounts it, and runs what it left pending; its
 *  container leaves the document however the mount ends. Hands back what was live once it unmounted, before any of
 *  its timers ran. */
export async function cycle(probe: LeakProbe, Story: ComponentType): Promise<Live[]> {
  const before = new Set(document.body.children);
  const host = document.body.appendChild(document.createElement('div'));
  let view: { unmount(): void } | null = null;
  try {
    view = render(<Story />, { container: host, wrapper: withIcons });
    await actSettled(async () => {});
    const portals = [...document.body.children].filter((el) => el !== host && !before.has(el));
    poke([host.firstElementChild, ...portals].filter((el) => el !== null));
    await actSettled(async () => {});
  } finally {
    view?.unmount();
    host.remove();
  }
  const left = probe.live();
  probe.flush();
  await actSettled(async () => {});
  probe.flush();
  return left;
}

/** Whether `r` is a timeout this repository's code set. One a library sets for itself, such as React Aria's tooltip
 *  cooldown or its announcer's, outlives the unmount by design, and is the library's to clear. */
function ownTimeout(r: Live): boolean {
  return r.kind === 'timeout' && /\/(packages|apps)\//.test(r.stack());
}

/** One test per case, each failing on whatever its second mount left behind, a timeout this repository's code left
 *  pending at its unmount too. Hands back the file's probe. */
export function describeTeardown(title: string, cases: [string, ComponentType][], minimum: number): () => LeakProbe {
  const probe = fileProbe();
  describe(title, { timeout: 30_000 }, () => {
    it(`finds at least ${minimum} cases`, () => {
      expect(cases.length).toBeGreaterThanOrEqual(minimum);
    });

    it.each(cases)('%s', async (_, story) => {
      await cycle(probe(), story);
      const before = probe().live();
      const dom = domResidue();
      const left = await cycle(probe(), story);
      expect(grownSince(before.filter(ownTimeout), left.filter(ownTimeout))).toEqual([]);
      expect(grownSince(before, probe().live())).toEqual([]);
      expect(domResidue()).toEqual(dom);
    });
  });
  return probe;
}
