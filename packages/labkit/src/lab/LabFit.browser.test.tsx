// The stylesheet a consumer imports, as this repo resolves it: two trials side by side scroll without windease's zone rules.
import '@weasel-js/labkit/styles.css';
import './LabFit.browser.test.less';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { Lab } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { type ReactNode, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { LabContribution } from '../chrome/labTypes';
import type { TrialContribution } from '../chrome/types';
import type { Instrument } from '../instrument/types';

// A lab must fit whatever it is mounted in without scrolling, which only real
// layout can show.

afterEach(cleanup);

const Stub: Instrument = {
  name: 'Stub',
  initialState: () => ({}),
  render: () => <div>stub</div>,
};

const floater: TrialContribution = {
  id: 'floater',
  region: 'sidebar',
  item: { title: 'Floater', undockAs: 'floating', body: <p>floating panel</p> },
};

const sidebarTree: LabContribution = {
  id: 'tree',
  region: 'sidebar',
  item: {
    title: 'Stories',
    body: Array.from({ length: 40 }, (_, i) => `Story ${i + 1}`).map((name) => (
      <p key={name}>{name}</p>
    )),
  },
};

const VIEWPORTS = {
  wide: { name: '1280x800', styles: { width: '1280px', height: '800px' } },
  medium: { name: '800x600', styles: { width: '800px', height: '600px' } },
  narrow: { name: '400x700', styles: { width: '400px', height: '700px' } },
};

type Host = 'reset' | 'wrapped' | 'framed';

// The frame wraps every story in divs of its own, so a fixture that needs a
// known ancestor chain builds that chain directly on <body> and portals into it.
function BodyHost({ host, children }: { host: Host; children: ReactNode }) {
  const [mount, setMount] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const outer = document.createElement('div');
    outer.className = `lk-fit-host lk-fit-host--${host}`;
    let target = outer;
    if (host === 'wrapped') {
      target = document.createElement('div');
      outer.appendChild(target);
    }
    if (host === 'framed') {
      // apps/site's shape: page content above a fixed-height frame.
      const heading = document.createElement('div');
      heading.className = 'lk-fit-heading';
      target = document.createElement('div');
      target.className = 'lk-fit-frame';
      outer.append(heading, target);
    }
    document.body.appendChild(outer);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publishes the mount node this effect creates
    setMount(target);
    return () => outer.remove();
  }, [host]);
  return mount ? createPortal(children, mount) : null;
}

type Fixture = 'fullscreen' | 'floating' | 'wrapped' | 'framed' | 'sidebar' | 'pair';

/** The element the lab is portaled into, per host. */
const MOUNT: Record<Host, string> = {
  reset: '.lk-fit-host--reset',
  wrapped: '.lk-fit-host--wrapped > div',
  framed: '.lk-fit-frame',
};

const HOST: Record<Fixture, Host> = {
  fullscreen: 'reset',
  sidebar: 'reset',
  floating: 'reset',
  wrapped: 'wrapped',
  framed: 'framed',
  pair: 'reset',
};

function scrolls(el: Element): string[] {
  const out: string[] = [];
  if (el.scrollHeight > el.clientHeight)
    out.push(`scrollHeight ${el.scrollHeight} > ${el.clientHeight}`);
  if (el.scrollWidth > el.clientWidth)
    out.push(`scrollWidth ${el.scrollWidth} > ${el.clientWidth}`);
  return out;
}

function fitProblems(fixture: Fixture, viewport: keyof typeof VIEWPORTS): string[] {
  const problems: string[] = [];
  const want = VIEWPORTS[viewport].styles;
  const got = `${window.innerWidth}px x ${window.innerHeight}px`;
  if (got !== `${want.width} x ${want.height}`) problems.push(`viewport is ${got}`);

  // A box that spills out of the lab is overflow even where the page has room
  // to absorb it, which is how a 100vh shell hid inside an embedded lab.
  const labBox = document.querySelector('.lk-lab')?.getBoundingClientRect();
  const shellBox = document.querySelector('.lk-shell')?.getBoundingClientRect();
  if (!labBox || !shellBox) return [...problems, 'no .lk-lab or .lk-shell'];
  if (shellBox.bottom > labBox.bottom + 1 || shellBox.right > labBox.right + 1) {
    problems.push(
      `.lk-shell ${shellBox.bottom}/${shellBox.right} spills out of .lk-lab ${labBox.bottom}/${labBox.right}`,
    );
  }

  const doc = document.scrollingElement ?? document.documentElement;
  for (const p of scrolls(doc)) problems.push(`document: ${p}`);

  const body = document.querySelector('.lk-shell-body');
  if (!body) return ['no .lk-shell-body'];
  for (const p of scrolls(body)) problems.push(`.lk-shell-body: ${p}`);

  const tiles = [...document.querySelectorAll('.lk-trial-tile')];
  if (tiles.length === 0) problems.push('no .lk-trial-tile');
  tiles.forEach((t, i) => {
    const h = t.getBoundingClientRect().height;
    if (!(h > 0)) problems.push(`tile ${i}: height ${h}`);
  });

  // The page itself must not scroll, menu bar and all.
  window.scrollTo(0, 5000);
  if (window.scrollY !== 0) problems.push(`window scrolled to ${window.scrollY}`);

  const mount = document.querySelector(MOUNT[HOST[fixture]])?.getBoundingClientRect();
  if (!mount) return [...problems, `no mount ${MOUNT[HOST[fixture]]}`];
  if (Math.abs(shellBox.height - mount.height) > 1)
    problems.push(`.lk-shell height ${shellBox.height} != host ${mount.height}`);

  const bar = document.querySelector('.lk-shell-menubar [role="menubar"]')?.getBoundingClientRect();
  const header = document.querySelector('.lk-shell-header')?.getBoundingClientRect();
  if (!bar || !header) return [...problems, 'no menu bar or header'];
  if (!(bar.height > 0)) problems.push(`menu bar height ${bar.height}`);
  if (bar.top < header.top - 1 || bar.bottom > header.bottom + 1)
    problems.push(
      `menu bar ${bar.top}–${bar.bottom} outside header ${header.top}–${header.bottom}`,
    );
  // One bar: the title, the menus and the controls share a row, and none of them is clipped.
  const title = document.querySelector('.lk-shell-title')?.getBoundingClientRect();
  if (!title) return [...problems, 'no title'];
  for (const child of document.querySelector('.lk-shell-header')?.children ?? []) {
    const box = child.getBoundingClientRect();
    if (box.top >= title.bottom || box.bottom <= title.top)
      problems.push(`${child.className} ${box.top}–${box.bottom} off the title's row`);
    if (box.right > header.right + 1)
      problems.push(`${child.className} ends at ${box.right}, past the header's ${header.right}`);
  }

  if (fixture === 'framed') {
    const frame = document.querySelector('.lk-fit-frame');
    const lab = document.querySelector('.lk-lab');
    const f = frame?.getBoundingClientRect();
    const l = lab?.getBoundingClientRect();
    if (!f || !l) return [...problems, 'no frame or lab'];
    if (Math.abs(l.height - f.height) > 1)
      problems.push(`lab height ${l.height} != frame ${f.height}`);
  }

  if (fixture === 'floating') {
    const panel = document.querySelector('.lk-panel-tile--floating')?.getBoundingClientRect();
    const host = document.querySelector('.lk-workspace-host')?.getBoundingClientRect();
    if (!panel || !host) return [...problems, 'no floating panel or workspace host'];
    if (panel.top < host.top || panel.right > host.right + 1) {
      problems.push(
        `floating panel ${panel.top},${panel.right} outside workspace ${host.top},${host.right}`,
      );
    }
  }

  if (fixture === 'sidebar') {
    const side = document.querySelector('.lk-lab__sidebar')?.getBoundingClientRect();
    const work = document
      .querySelector('.lk-lab__main > .lk-workspace-host')
      ?.getBoundingClientRect();
    if (!side) return [...problems, 'no .lk-lab__sidebar'];
    if (!work) return [...problems, 'no workspace in .lk-lab__main'];
    if (!(side.width > 0)) problems.push(`lab sidebar width ${side.width}`);
    if (!(work.width > 0)) problems.push(`workspace width ${work.width}`);
    if (work.left < side.right - 1) {
      problems.push(`workspace left ${work.left} overlaps sidebar right ${side.right}`);
    }
  }
  return problems;
}

const FIXTURES: Fixture[] = ['fullscreen', 'floating', 'wrapped', 'framed', 'sidebar', 'pair'];
const CASES = FIXTURES.flatMap((fixture) =>
  (Object.keys(VIEWPORTS) as (keyof typeof VIEWPORTS)[]).map((viewport) => ({ fixture, viewport })),
);

test.each(CASES)('$fixture fits a $viewport viewport', async ({ fixture, viewport }) => {
  const { width, height } = VIEWPORTS[viewport].styles;
  await page.viewport(Number.parseInt(width, 10), Number.parseInt(height, 10));
  renderWithIcons(
    <BodyHost host={HOST[fixture]}>
      <Lab
        title={`Fit: ${fixture}`}
        instruments={[Stub]}
        opening={fixture === 'pair' ? ['Stub', 'Stub'] : undefined}
        chrome={fixture === 'floating' ? [floater] : undefined}
        labChrome={fixture === 'sidebar' ? [sidebarTree] : undefined}
      />
    </BodyHost>,
  );
  if (fixture === 'pair') {
    // The tiles' resize handles mount once the grid has measured them.
    await waitFor(() => {
      if (!document.querySelector('[data-affordance-hit^="resize-y"]'))
        throw new Error('no handles');
    });
  }
  if (fixture === 'floating') {
    await userEvent.click(await screen.findByRole('button', { name: 'Undock Floater' }));
  }
  // Each distinct set of problems and when it was seen. An onto log keeps only stdout, which
  // has neither vitest's failure report nor a console.error, so a failure logs this there.
  const t0 = performance.now();
  const seen: string[] = [];
  let last: string | undefined;
  try {
    await waitFor(
      () => {
        const problems = fitProblems(fixture, viewport).join('; ');
        if (problems !== last) seen.push(`${Math.round(performance.now() - t0)} ms: ${problems}`);
        last = problems;
        if (problems) throw new Error(problems);
      },
      // The lab mounts its tiles only once it has been measured, which took a loaded CI runner over 2 s.
      { timeout: 10_000 },
    );
  } catch (error) {
    // eslint-disable-next-line no-console -- stdout is the only stream an onto log keeps
    console.log(
      `LabFit ${fixture} ${viewport}, fonts ${document.fonts.status}:\n  ${seen.join('\n  ')}`,
    );
    throw error;
  }
  expect(fitProblems(fixture, viewport)).toEqual([]);
  if (fixture === 'fullscreen' && viewport === 'wide') {
    // Overwritten each run, under the gitignored screenshot directory.
    await page.screenshot({ path: '__screenshots__/LabFit.browser.test.tsx/lab-wide.png' });
  }
});

test.each([
  ['Add trial', 'Lab'],
  [/^Theme: /, 'View'],
])('hands focus from %s to the %s menu when the header narrows', async (control, menu) => {
  const { getByTestId } = renderWithIcons(
    <div data-testid="resizable-lab" style={{ width: 900, height: 600 }}>
      <Lab instruments={[Stub]} />
      <button type="button">Outside lab</button>
    </div>,
  );
  const host = getByTestId('resizable-lab');
  const button = await screen.findByRole('button', { name: control });
  const title = screen.getByRole('menuitem', { name: menu });
  button.focus();
  expect(document.activeElement).toBe(button);

  host.style.width = '400px';
  await waitFor(() => expect(document.activeElement).toBe(title));

  host.style.width = '900px';
  await screen.findByRole('button', { name: control });
  expect(document.activeElement).toBe(title);

  button.focus();
  const outside = screen.getByRole('button', { name: 'Outside lab' });
  outside.focus();
  host.style.width = '400px';
  await waitFor(() => expect(screen.queryByRole('button', { name: control })).toBeNull());
  expect(document.activeElement).toBe(outside);
});
