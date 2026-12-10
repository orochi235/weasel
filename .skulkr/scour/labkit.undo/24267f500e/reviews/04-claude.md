## Re-offering rulers in one commit leaves `target.current` null, so `trial.snap` and the camera's guide snap stop working
- where: packages/labkit/src/rulers/trialGuides.ts:89 (useTrialGuides, `offer`)
- scenario: `offer(t)` sets `target.current = t` at once, but its cleanup sets `target.current` inside a `setOffers` updater, which runs only at the next render. When an effect re-offers (StrictMode's mount/unmount/mount in dev, or `useOfferedRulers`' effect rerunning because `rulers`/`yAxis` changed), the sequence is: `offer(t1)` → target=t1; cleanup(t1) queues an updater; `offer(t2)` → target=t2. At render the updaters run in order: `[t1]`, then filter t1 → `[]` and **target=null**, then `[t2]`. `offers` ends as `[t2]` (so `offered` is true and the Guides menu shows), but `target.current` is null: `snap(p)` returns `p` unchanged and `snapDep`'s view getter returns null, so guides never snap. It should end with target=t2.
- evidence: read
- severity: high
- fix: packages/labkit/src/rulers/trialGuides.ts
- size: function
- cause: ref written as a side effect inside a deferred state updater, out of order with the synchronous write in `offer`
- confidence: likely

## Rulers are rebuilt and re-offered on every render when `rulers={{ lengths: [...] }}` is written inline
- where: packages/labkit/src/rulers/useTrialRulers.ts:26 (useOfferedRulers)
- scenario: an instrument declared with `rulers: { lengths: [cm(1), cm(5)] }` inside a component body (or `unit` built inline) gives a new array each render. `lengths` is a `useMemo` key, so `createRulers` runs each render, a fresh `Rulers` object replaces the one the camera drew (its view state is lost), and the offer effect withdraws and re-offers each time — which, via the finding above, also leaves `target.current` null. The memo should key on the lengths' contents, not array identity.
- evidence: read
- severity: medium
- fix: packages/labkit/src/rulers/useTrialRulers.ts
- size: function
- cause: memo keyed on caller-built array/object identity
- confidence: likely

## `stateOp` keeps `before` by reference, so a value mutated in place after the snapshot undoes to the changed value
- where: packages/labkit/src/undo/stateOp.ts:13 (stateOp)
- scenario: the doc says the snapshot is taken before the change lands. A caller passing the live value (`stateOp(read(), read, write)`) whose state object is then mutated in place (an array pushed to, an object field set) has `before` mutated too; undo then writes `structuredClone(before)`, which is the new state, and the undo does nothing. `after` is cloned on capture; `before` is not, though one `T` across all three is supposed to keep the snapshot honest.
- evidence: read
- severity: low
- size: line
- cause: `before` not cloned at construction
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

<!-- done: 3 findings, files read: 23 -->
