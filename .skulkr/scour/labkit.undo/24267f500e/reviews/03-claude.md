# Findings: labkit.part2_2

## Re-offering rulers can leave `target.current` null while a camera still offers them, so snapping silently stops
- where: packages/labkit/src/rulers/trialGuides.ts:89 (useTrialGuides, `offer`)
- scenario: `offer` sets `target.current = t` at once, but its release sets `target.current` inside a `setOffers` updater, which React may run later, during the next render. When an updater from a release is still queued as a new offer arrives, the updaters run in order at render. For example, two cameras A and B re-offer on one commit: A's release runs eagerly, then B's release, A′'s offer and B′'s offer are queued. Or the offer effect reruns (new `rulers` from a changed `unit`/`lengths`/`yAxis`) while the provider has a pending update, such as a `write` from a toggle. B's release then runs on `[B]` and sets `target.current = null`. The appends that follow never set it. Result: `offers` holds A′ and B′ (`offered` is true, the Guides menu shows), but `snap()` returns `p` unchanged and `snapDep` reads a null view until another offer happens. `target.current` should follow the latest offer, e.g. derived from `offers` after commit, or kept in step on both offer and release outside the updater.
- evidence: read
- severity: medium
- size: function
- cause: ref written inside a state updater, out of order with the synchronous write in `offer`
- confidence: likely

## A `rulers` option written inline with `lengths` or `unit` rebuilds the rulers and re-offers them on every render
- where: packages/labkit/src/rulers/useTrialRulers.ts:26 (useOfferedRulers)
- scenario: An instrument written as `rulers={{ lengths: [...] }}` or `{ unit: { system: X } }` inside a render passes a new array or object each render. The `useMemo` keys on `lengths`/`unit` by identity, so it calls `createRulers` again each time. The view and any drag in progress are lost, and the effect releases and re-offers. Each re-offer calls `setOffers` on the provider, which re-renders the provider and the camera under it. That produces another new `lengths`, so the loop renders without end (or until React's update-depth limit). Each re-offer also hits the `target.current` race above. The key should be something stable, such as the `lengths` values and the unit's identity fields, or the option should be documented as needing a stable reference.
- evidence: read
- severity: medium
- size: function
- cause: memo keyed on caller-built object/array identity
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
