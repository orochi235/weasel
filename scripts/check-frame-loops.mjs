#!/usr/bin/env node
/**
 * Every frame loop in the kit and its apps runs behind `useVisibleRaf`, so a loop does no
 * work nobody can see. This fails the build on a bare `requestAnimationFrame`
 * or `setInterval` in package or app source.
 *
 * To add a site to the allowlist, say in the entry why the loop cannot go
 * through the gate. An entry covers one use: a second in the same file fails
 * until the entry says how many it covers and why.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { judgeUses, matchLines, sourceFiles } from './lib/allowlisted-uses.mjs';
import { cli } from './lib/help.mjs';
import { packageDirs } from './lib/package-dirs.mjs';

/** Paths that may name `requestAnimationFrame` or `setInterval`, and why. `[why, uses]` covers more than one use. */
const ALLOWED = new Map([
  ['packages/react/src/scheduledFrame.ts', ['the gate itself: `useVisibleRaf` schedules each loop\'s frame here, on its target\'s window', 2]],
  ['packages/forge/src/frame/afterPaint.ts', 'not a loop: a story waits for one painted frame after its fonts settle before announcing it rendered'],
  ['packages/forge/src/frame/a11yHighlight.ts', 'not React-owned: measure visible accessibility targets once per frame to follow movement that emits no event'],
  ['packages/text-dom/src/testing/overlayReady.ts', 'test helper, not a loop: waits a bounded number of frames for the edit overlay to mount and settle'],
  ['packages/react/src/testing/frameClock.ts', ['test helper, not a loop: wraps the frame functions to hold the frames an async act would otherwise never outlast', 4]],
  ['packages/react/src/testing/leakProbe.ts', 'test helper, not a loop: names the interval function for `leak/clocks.ts` to wrap'],
  ['packages/react/src/testing/leak/clocks.ts', ['test helper, not a loop: wraps the frame and interval functions to count what a tree leaves scheduled, and puts them back', 3]],
  ['packages/core/src/canvas/testing/stubCanvasContext.ts', 'test helper, not a loop: waits for one frame so a test can read what the canvas painted'],
  ['packages/ui/src/renderWindow.ts', 'not a loop: a keyboard move waits one frame for the render it asked for before giving up on it'],
  ['packages/ui/src/components/Along/runText.ts', 'not a loop: a burst of style and size changes no mutation reports redraws the curved label copies once, one frame later'],
  ['packages/ui/src/components/Slider/ReadoutsBelow.tsx', 'not a loop: a readout that resized restaggers its row one frame later, since writing the row\'s height inside the observer is a ResizeObserver loop'],
  ['packages/labkit/src/lab/still.ts', 'not a loop: a still waits a bounded number of frames after its fonts settle before announcing it painted'],
  ['packages/labkit/src/loupe/watchBeneath.ts', 'not a loop: a burst of moves among the registered regions remeasures the lens once, one frame later'],
  ['packages/forge/src/vite/watchProbe.ts', ['not a frame loop: the dev server rewrites a probe file in its Node process until the file watcher reports it or a deadline passes', 2]],
  ['packages/forge/src/vite/watchRecovery.ts', ['not a frame loop: an unref\'d timer in the dev server\'s Node process stats served files while the file watcher is quiet', 1]],
  ['packages/forge/src/vite/outsideWatch.ts', ['not a frame loop: an unref\'d timer in the dev server\'s Node process looks for files added outside the vite root', 1]],
  ['packages/forge/src/vite/propControls.ts', ['not a frame loop: an unref\'d timer in the dev server\'s Node process stats TypeDoc\'s JSON, which vite\'s watcher ignores', 1]],
  ['packages/forge/src/vite/gitRefs.ts', ['not a frame loop: an unref\'d timer in the dev server\'s Node process stats git\'s refs for a move no file event reported', 2]],
  ['packages/devtools/src/page/hook.ts', ['not a loop: a devtools session waits one frame to send the change notices that frame gathered as one, where the platform has frames', 2]],
  ['apps/chart/src/testing/pointer.ts', 'test helper, not a loop: waits a given number of frames for a dispatched pointer event to paint'],
  ['apps/guide-stoat/src/steps/37-views/testing/seamDirection.tsx', 'test helper, not a loop: waits one frame for a seam to settle on its side after the row\'s direction changes'],
  ['packages/hud/src/textInputHost.ts', 'not React-owned: while a HUD text edit runs, its hidden input reads the canvas\'s rect once a frame to follow a move no event reports, and stops with the edit'],
  ['packages/replay/src/replayWaits.ts', ['not a loop: a recording replays one event per frame, and finishes', 2]],
]);

const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-examples', 'examples']);
const isSource = (name) =>
  /\.(ts|tsx)$/.test(name) &&
  !/\.(test|spec|stories)\.(ts|tsx)$/.test(name) &&
  !name.endsWith('.d.ts') &&
  name !== 'test-setup.ts';

/**
 * The 1-based lines of `source` that name `requestAnimationFrame` or `setInterval` outside a comment. Any use
 * counts, not only a call: an alias or a `.bind` is a loop one step removed, and a call can put its `(` on the
 * next line.
 */
export const frameLoopLines = (source) => matchLines(source, /\b(?:requestAnimationFrame|setInterval)\b/g);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  cli(import.meta.url, {
    summary: 'Fails on a bare `requestAnimationFrame` or `setInterval` in package or app source that its allowlist does not cover; route the loop through `useVisibleRaf`.',
  });
  const ROOT = fileURLToPath(new URL('..', import.meta.url));
  const APPS = join(ROOT, 'apps');
  const roots = [
    ...packageDirs(ROOT).map(({ dir }) => join(dir, 'src')),
    // An app is a reference implementation, held to the same rule, and keeps its source at its root or under src/.
    ...readdirSync(APPS).map((app) => join(APPS, app)),
  ];

  const found = new Map();
  for (const src of roots) {
    try {
      if (!statSync(src).isDirectory()) continue;
    } catch {
      continue;
    }
    for (const file of sourceFiles(src, { skip: SKIP_DIRS, keep: isSource })) {
      const lines = frameLoopLines(readFileSync(file, 'utf8'));
      if (lines.length) found.set(relative(ROOT, file), lines);
    }
  }
  const { offenders, stale } = judgeUses(found, ALLOWED);

  if (offenders.length > 0) {
    console.error(
      `check:frame-loops — ${offenders.length} bare requestAnimationFrame or setInterval use(s) in kit or app source:\n` +
        offenders.map((o) => `  ${o}`).join('\n') +
        "\n\nRoute the loop through `useVisibleRaf` from @weasel-js/react. A loop that\n" +
        'measures elapsed time also needs `onResume` to rebase its clock.\n' +
        'A file listed here is on the allowlist for fewer uses than it has.\n' +
        'See docs/proposals/2026-08-26-loops-stop-when-unseen.md.',
    );
    process.exit(1);
  }
  if (stale.length > 0) {
    console.error(
      `check:frame-loops — allowlist entries covering uses their files no longer have:\n` +
        stale.map((s) => `  ${s}`).join('\n') +
        '\n\nLower or remove each entry in scripts/check-frame-loops.mjs, so a new bare use cannot take its place.',
    );
    process.exit(1);
  }

  console.log('frame loops: every kit and app loop runs behind the visibility gate.');
}
