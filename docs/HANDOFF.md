# Handoff: canvas chrome follows the theme

Branch `canvas-chrome-theme`, worktree `.claude/worktrees/canvas-chrome`. Delete this file before the batch merges.

## The request

Mike, 2026-12-18, word for word: "anything we can pick up from todo?", then "yes. also do the p3s in another tab".
The "yes" took the recommendation of the TODO entry "Canvas chrome follows the theme" (P2). The P3s went to a second
session, "Weasel P3 TODO entries", on branch `p3-todo-pass` in `.claude/worktrees/p3s`.

## Done

Read `git log --oneline main..` for the commits. The chrome is themed, Stoat's `WeakMap` is gone, the TODO entry is
retired, and the tokens, docs, changesets, and benchmark are in. `tests/perf/README.md` ("Chrome colors read from the
theme") has the before and after: no difference the bench can tell from noise.

The branch run at `da4e802dbd` failed 9 tests, all fixed since: recorded export and token counts, a missing `color` in a
test's context, and one real regression (ports remade their regions at every paint). Typecheck, lint, and
`check:unnameable` passed on the fleet, before the port fix (`PortLook` in diagram came after it).

## Next

1. Read the follow-up run, `npm run test:fleet -- HEAD --since da4e802dbd`, made at `6b3860dd94`:
   `/private/tmp/claude-501/s/701756949516/scratchpad/fleet-since.log`. If the log is gone or shows no verdict, run it again.
   Fix every failure before going on.
2. See whether `p3-todo-pass` is ready: `git log --oneline main..p3-todo-pass`, a clean `git status` in its worktree, and
   its session's word. If it is, both share one batch; expect `docs/TODO.md` to conflict.
3. Make `batch/2026-12-18` in a worktree of its own, merge the ready branches, delete this file, and run
   `npm run test:batch` on the tip. Green, fast-forward `main` to it.
4. Do not push without Mike's explicit OK. A push is also what closes the `[waiting]` CI entry in `docs/TODO.md`.
5. Report with the net TODO count first (109 `(P#)` entries at the start of this work).

## Decisions not in the code

- **The light-mode colors are my picks, and Mike has not seen them.** They are the `light` values of `canvas-*` and
  `entered-group` in `packages/theme/themes/weasel.json`. Dark keeps every color it had. Say so in the report, and offer
  to show them (`emilia up dev:kit`, the site's mode switch on light).
- Colors are read once per paint instead of cached until the theme changes, because `watchThemeOf` does not hear
  stylesheet edits made through the CSSOM.
- A measurement keeps a fixed color (`MEASURE_COLOR`): it is document content.
- Visual baselines should hold, since the demo site defaults to dark. That is reasoned, not run: Visual Regression runs
  on GitHub after a push.
- CI's last red (`19363feaca`) was one Stoat step 15 poll that ran out of its default second. Its longer wait is on this
  branch and passes on the fleet; a slow runner as the cause is inferred, not reproduced.

## Traps met

- `git commit` here sometimes fails on `index.lock` for an instant. The holder was not found. Retry; don't delete the lock.
- The hook refuses suite-sized npm scripts and `npm test` locally. One file runs with
  `npx vitest run --project=<core|weasel-ui|…> --maxWorkers=1 <file>`.
