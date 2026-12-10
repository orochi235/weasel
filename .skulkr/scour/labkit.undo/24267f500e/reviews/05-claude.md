## The rulers' snap target is left null when an offer and the withdrawal of another are processed in one render
- where: packages/labkit/src/rulers/trialGuides.ts:84 (useTrialGuides, `offer`)
- scenario: `offer` sets `target.current = t` at call time, but its cleanup sets `target.current` inside a `setOffers` updater, which React runs only at the next render unless the queue was empty (eager state). When a cleanup and a new offer are both queued, the updaters run in order at render: the new offer's updater appends `t2`, but the cleanup's updater runs over a `prev` that does not yet include an offer queued after it, or it runs after the offer and filters, and either way assigns `next.at(-1)` from a list that is stale relative to the synchronous `target.current = t` the new offer already made. Concretely, under StrictMode's mount → cleanup → remount (the first `setOffers` is still pending, so the cleanup's update is not eager): updaters run as add(t), remove(t) → `target.current = null`, add(t). Result: `offers = [t]`, `offered` true, rulers drawn, but `target.current === null`, so `trial.snap` returns `p` unsnapped and `snapDep`'s `view()` returns null, so the guides never snap. The same interleaving can follow a rulers rebuild (option / `yAxis` change: cleanup of the old offer then offer of the new one in one commit) when the fiber already has a pending update. Should: `target.current` always be the last entry of the committed `offers`.
- evidence: read
- severity: medium
- fix: packages/labkit/src/rulers/trialGuides.ts
- size: function
- cause: side effect on a ref inside a deferred setState updater, racing a synchronous ref write
- confidence: likely

## A `stateOp` whose value read back as `undefined` after the change never redoes
- where: packages/labkit/src/undo/stateOp.ts:16 (stateOp)
- scenario: `invert` captures `after = structuredClone(read())`; `read` is typed `() => T | undefined` and useTrialWrites passes `configValueAt(over.current?.values, path)`, which is `undefined` for an unset path. If the recorded change left the path unset (a write that clears a lab-level value), undo writes `before` back, and redo then sees `after === undefined` and does nothing: the value stays at `before`, while the history reports the step redone. Should: redo restore the post-change state, including "unset" (track whether `after` was captured separately from its value).
- evidence: read
- severity: low
- fix: packages/labkit/src/undo/stateOp.ts
- size: line
- cause: `undefined` used both as "not captured yet" and as a captured value
- confidence: likely

## Files read
packages/labkit/src/rulers/trialGuides.ts
packages/labkit/src/rulers/types.ts
packages/labkit/src/rulers/useTrialRulers.ts
packages/labkit/src/styles.dev.ts
packages/labkit/src/styles.less
packages/labkit/src/test-setup.ts
packages/labkit/src/testing/lab.ts
packages/labkit/src/testing/lens.ts
packages/labkit/src/testing/liveTest.ts
packages/labkit/src/theme/Interstellar.stories.less
packages/labkit/src/theme/Interstellar.stories.tsx
packages/labkit/src/theme/base.less
packages/labkit/src/theme/index.ts
packages/labkit/src/theme/interstellar.ts
packages/labkit/src/tools/labTool.ts
packages/labkit/src/tools/types.ts
packages/labkit/src/undo/editStamp.ts
packages/labkit/src/undo/historyStamps.ts
packages/labkit/src/undo/index.ts
packages/labkit/src/undo/stateOp.ts
packages/labkit/src/undo/useUndoKeys.ts
packages/labkit/src/vite/index.ts
packages/labkit/src/vite/labRoutes.ts

<!-- done: 2 findings, files read: 23 -->
