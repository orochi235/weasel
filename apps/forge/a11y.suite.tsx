import '@weasel-js/forge/shell.css';
import '@weasel-js/forge/frame.css';
import { loadStories, runAxe, runStory } from '@weasel-js/forge/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import index from 'virtual:forge-a11y-index';
import { STORY_MODULES as modules, portaledRoots, storyKey } from './a11y.files';
import { excused, JUDGED, KNOWN, stale, type Unswept, UNSWEPT, unsweptProblem } from './a11y.known';
import { type Browser, finishing, unringed } from './a11y.ring';
import { shardOf } from './a11y.shards';
import setup from './forge.frame';

// Every story of ui and labkit, rendered as the workshop renders it and judged by axe in light and dark mode.

/** Rules off for every story, each with why. */
const OFF: Readonly<Record<string, string>> = {
  'heading-order': 'a story is a fragment with no page outline around it to place its headings in',
  'label-content-name-mismatch':
    'flags controls showing a value, a count or a shortcut beside a name taken from what they edit, which WCAG 2.5.3 leaves alone',
};

let browser: Browser;

const MODES = ['light', 'dark'] as const;
const FOCUS_RING = 'focus-ring';

/** Waits out every finite animation in `root`, its own fade-in included: axe judges text by the opacity it has now. */
const settled = (root: HTMLElement) => finishing(root.getAnimations({ subtree: true }));

/** Loads a story file under the identity the workshop's index gives it (`scripts/vitest-forge-a11y-index.ts`): its
 *  title, autoTitle's where the meta names none, and its meta's `id`. */
const loadFile = async (path: string) => {
  const entry = index[storyKey(path)];
  if (!entry) throw new Error(`${storyKey(path)}: the story index holds no story of this file`);
  const mod = (await modules[path]!()) as Record<string, unknown>;
  const { title, metaId } = entry;
  return { mod, title, metaId, stories: loadStories(mod, title, setup.parameters, metaId) };
};

const checkUnswept = (path: string, entry: Unswept) => {
  it.each(entry.stories)(`%s still faults as UNSWEPT records: ${entry.why}`, async (name) => {
    const { mod, title, metaId, stories } = await loadFile(path);
    const render = () => runStory(mod, name, path, title, { setup, metaId, globals: { mode: 'light' } });
    expect(await unsweptProblem(entry, stories.find((s) => s.exportName === name), render)).toBeNull();
  }, 120_000);
};

/** A skipped test for each isolated story of the file, named as forge's story tests name theirs. */
const reportIsolated = async (path: string) => {
  // A file that cannot load faults in the test that judges it.
  const stories = await loadFile(path).then((file) => file.stories, () => []);
  for (const story of stories) if (story.isolate !== null) it.skip(`${story.name} (isolated: ${story.isolate})`, () => {});
};

const judgeFile = async (path: string) => {
  const key = storyKey(path);
  const unswept = Object.hasOwn(UNSWEPT, key) ? UNSWEPT[key]! : null;
  if (unswept) checkUnswept(path, unswept);
  await reportIsolated(path);
  const known = KNOWN[key] ?? {};
  const judged = JUDGED[key] ?? [];
  const off = Object.keys(OFF).filter((rule) => !judged.includes(rule));
  const seen = new Map<string, Set<string>>();
  const setAside = (rule: string, story: string) => seen.set(rule, (seen.get(rule) ?? new Set()).add(story));
  let runs = 0;
  /** Set once a mode finds no story of the file to sweep: KNOWN's entries for it can then never be met. */
  let noneSwept = false;

  it.for(MODES)('passes axe in %s mode', { timeout: 120_000 }, async (mode, { skip }) => {
    const { mod, title, metaId, stories } = await loadFile(path);
    const swept = stories.filter((s) => s.isolate === null && !unswept?.stories.includes(s.exportName));
    if (swept.length === 0) {
      noneSwept = true;
      skip('no story of the file is swept');
    }
    const found: string[] = [];
    for (const story of swept) {
      const before = new Set(document.body.children);
      await runStory(mod, story.exportName, path, title, {
        setup,
        metaId,
        globals: { mode },
        check: async (host) => {
          await settled(host);
          expect(host.closest('[data-wzl-mode]')?.getAttribute('data-wzl-mode')).toBe(mode);
          // What the story put straight into the body is the story's too: a dialog or popover portaled there.
          const portals = portaledRoots(before, host);
          for (const root of portals) await settled(root);
          for (const root of [host, ...portals]) {
            const report = await runAxe(root, { page: false, off });
            for (const v of report.violations) {
              if (excused(known, v.id, story.exportName)) {
                setAside(v.id, story.exportName);
                continue;
              }
              for (const node of v.nodes) found.push(`${story.name}: ${v.id} (${v.impact}) ${node.target.join(' ')}\n    ${node.html.slice(0, 240)}\n    ${node.failureSummary ?? v.help}`);
            }
          }
          // Not an axe rule: every stop Tab reaches draws a ring. Checked in one mode, to halve the tabbing.
          if (mode !== 'light') return;
          const bare = await unringed(host, browser);
          if (bare.length > 0 && excused(known, FOCUS_RING, story.exportName)) setAside(FOCUS_RING, story.exportName);
          else for (const el of bare) found.push(`${story.name}: ${FOCUS_RING} ${el}`);
        },
      });
    }
    runs += 1;
    if (found.length > 0) throw new Error(`${found.length} violation(s):\n${found.join('\n')}`);
  });

  it.runIf(Object.keys(known).length > 0)('still has every violation KNOWN lists for it', () => {
    // A mode that failed reports itself. With no story swept nothing set an entry aside, so every one is stale.
    if (!noneSwept && runs < MODES.length) return;
    expect(stale(known, seen)).toEqual([]);
  });
};

/**
 * Judges one shard of the story files (`a11y.shards.ts`). One file judging all of them ran 473 s, longer than
 * the rest of the browser project took across 18 tabs (teitou, 2026-11-19); each `a11y.<n>.browser.test.tsx`
 * calls this with its own shard, so the tabs share them.
 */
export const describeA11y = (shard: number, from: Browser) => {
  browser = from;
  // Stories mount outside act() and the sweep waits like a user; testing-library, imported beside it, turns act on.
  const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  let was: boolean | undefined;
  beforeAll(() => { was = env.IS_REACT_ACT_ENVIRONMENT; env.IS_REACT_ACT_ENVIRONMENT = false; });
  afterAll(() => { env.IS_REACT_ACT_ENVIRONMENT = was; });
  describe.each(shardOf(Object.keys(modules), shard))('%s', judgeFile);
};
