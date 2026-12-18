# Handoff: eight P3 entries

Branch `p3-todo-pass`, worktree `/Users/mike/src/weasel/.claude/worktrees/p3s`. Delete this file in the branch's last
commit. `canvas-chrome-theme` has a `docs/HANDOFF.md` of its own, so merging `main` may conflict here.

## The request

Mike, 2026-12-18, in the session "Todo list follow-up", after it listed canvas chrome (P2) and these P3s as "smaller jobs
I can do alone":

> yes. also do the p3s in another tab

This branch is the other tab. The full brief he sent is the first message of
`~/.claude-msb/projects/-Users-mike-src-weasel/aa2e3d2d-4e9d-46ab-9f01-5fcc660e5112.jsonl`. In short: finish the eight
entries below, leave "Canvas chrome follows the theme" and `packages/*/chrome` colors to the other session, leave the
two contrast entries alone, check each entry against the code before building, and retire each entry in the commit that
closes it. Nobody edits the main checkout. Pushing needs Mike's OK.

**The number:** `grep -c '^- \*\*(P[0-9.]*) \[' docs/TODO.md`, 96 when the branch was cut. The MenuBar entry had no owner
tag, so it is not in that count.

## Where each entry stands

`git log --oneline main..HEAD` shows what is committed.

| Entry | State |
|---|---|
| MenuBar handle | committed |
| `rotate="auto"` with `keyPoints` running back | committed |
| Position tracks in straight lines | committed |
| Replaying a mix clock | committed |
| Radio choice disabled with a reason | written; commit once its run is green, if not yet in the log |
| ItemList cuts and heads in ARIA | written; commit once its run is green, if not yet in the log |
| `ClockFrames` replays from 0 | not started; see below |
| fast-check 5 | not started; last, in a commit of its own |

## Decisions not in the code

- Arrow keys land on a control disabled for a reason in every roving container, without choosing it. Claude's call, not
  Mike's; say so in the report. `docs/unruled.md` records it.
- A selectable `ItemList` or HUD list with cuts or group heads is a `grid`, not a `listbox`, which may own only options.
  Each cut or head is a `row` holding a `gridcell`, or a `listitem` in a plain list. The rows stay flat siblings.
- **The ItemList entry closes on "an axe check", and none was run.** Mike's standing rule is that axe gets nothing without
  his explicit permission. `ItemList.cuts.test.tsx` checks which roles each element owns instead. The report must say so.
- The other session was told to batch `canvas-chrome-theme` alone. This branch merges `main` in after that lands, resolves
  `docs/TODO.md` here, and then runs its own batch.

## `ClockFrames`

Only a clock with a `mix` still costs a run per frame. blits 2.0.0, the installed version, still has nothing that copies a
live transport with its mixes: `project` only reads one ahead, and its own TODO says nothing turns a copy back into a live
mix (`~/src/blits/docs/TODO.md`, "The re-evaluating seek"). Untried: one shared run with full history that each frame
reads by seeking or projecting. If that cannot work, the entry waits on a blits change and release, which is Mike's to
approve. Say that plainly rather than narrowing the entry.

## fast-check 5

5.0.1 is the current release, and it is ESM only. 610 files import the default export, which is gone. The codemod awaits
every `fc.assert` and `fc.sample` and renames `infiniteStream`.

- `fc.sample` at module scope: `pdf/src/roundtrip.pbt.test.ts` and `pdf/src/writePdf.pbt.test.ts`. Through a helper:
  `prefs-schema/src/testing/pbt.fixture.pbt.test.ts`.
- `timeout` passed to `assert`: `animator/src/timeline/timeline.pbt.test.ts`.
- The gate needs a check that fails on an unawaited `assert` or `sample`.
- Lockfile: `npm install --package-lock-only --ignore-scripts` (`docs/traps/build-dev.md`).

## Before the batch

Root typecheck, `check:size`, `check:changesets`, `check:unnameable -- --build <package dirs>`, the exports inventory, and
biome on the labkit clock files (from `packages/labkit`). None has been run over the whole branch, except that
`check:changesets` passed before the last two entries. fast-check changes a dependency, so the batch needs a full run.

## Traps met here

- A hook refuses suite-sized commands, and eslint on a glob or directory. A refused command runs none of its parts, so
  keep file edits in a call of their own and check `git status` afterward. This lost two entries' edits until replayed.
- A fleet wrapper's background task exits 0 whatever the job did. Read its log for `FAIL`, the counts, and `exit N`.
- studio runs one browser job at a time and answers a second with 403.
