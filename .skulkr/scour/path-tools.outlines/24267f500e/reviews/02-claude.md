## Join's `enabled` plans with default options while `run` plans with the given params
- where: packages/path-tools/src/pathCommands/cutJoin.ts:164 (createJoinPathsAction.enabled)
- scenario: a join built by `createJoinPathsAction` whose `options(params)` changes whether a join is possible (e.g. a max gap or span mode read from params) → `enabled` calls `plan(deps)` with no params, so `options(undefined)` decides availability; the action can show enabled and then do nothing in `run`, or show disabled for params that would join. The two answer one question two ways.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathCommands/cutJoin.ts
- size: line
- cause: enabled ignores the params it receives (`(deps, _at, _carried, params)`)
- confidence: likely

## Create Outlines is enabled for a node whose outline has no parts
- where: packages/path-tools/src/outlines/createOutlinesAction.tsx:75 (createOutlinesAction.enabled)
- scenario: select an empty text node (its outline exists but `parts()` is empty) → the command shows enabled; running it hits `noop: no-outlines` in `applyCreateOutlines` (createOutlines.ts:108) and nothing happens. The two places decide "has an outline to convert" differently.
- evidence: read
- severity: low
- fix: packages/path-tools/src/outlines/createOutlines.ts
- size: function
- cause: enabled tests outline presence, apply tests parts().length
- confidence: likely

## Outline Stroke is enabled from `getPaint` alone, but applying needs `getWorldPath` too
- where: packages/path-tools/src/outlines/outlineStrokeAction.tsx:39 (outlineStrokeAction.enabled)
- scenario: an adapter that implements `getPaint` but returns `undefined` from `getWorldPath` for a stroked node (or omits `getWorldPath`) → `enabled` says true via `hasStroke(getPaint(id).stroke)`; `paintedPaths` (outlineStroke.ts:29) finds no path, falls through to `getOutline`, which a plain path lacks, and the run is a silent `noop`. Also `hasStroke` and `resolveStroke(...).paint` can disagree on a stroke without a paint.
- evidence: read
- severity: low
- fix: packages/path-tools/src/outlines/outlineStroke.ts
- size: function
- cause: enabled and apply read different adapter methods
- confidence: likely

## A non-outline error thrown during an outline conversion becomes an unhandled promise rejection
- where: packages/path-tools/src/outlines/createOutlinesAction.tsx:65 (createOutlinesAction.invoker.run); also outlineStrokeAction.tsx:31
- scenario: `applyCreateOutlines`/`applyOutlineStroke` rethrow anything that is not a `NodeOutlineError` (an adapter's `createPathNode` throwing, `dispatchApplyBatch` failing) → `withOutlines` is async, so the throw rejects its promise, and `void …then(...)` has no catch: the error surfaces only as an unhandled rejection, with no notice to the user, where the synchronous invoker would have thrown to the dispatcher.
- evidence: read
- severity: low
- size: line
- cause: `void` promise with no rejection handler
- confidence: likely

## Path-effect params clamp the bottom of counts but not the top, so one large value hangs the derivation
- where: packages/path-tools/src/pathEffects/params.ts:30 (effectSettings: tween.steps, repeatAlong.count, roughen.detail, zigzag.ridges)
- scenario: `runAction('tween', { steps: 1e7 })` or `editPathEffectAction` with `{ count: 1e7 }` → the value passes `num`, is rounded and floored at 0, and is written into the document; every frame's derivation then builds millions of shapes/points. The forms (effectForms.ts) cap these at 200/500/100/100, but the reader that says it keeps "a stray value … rather than written into a document" never applies those maxima.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEffects/params.ts, packages/path-tools/src/pathEffects/effectForms.ts
- size: function
- cause: form min/max not applied when reading params
- confidence: likely

## Files read
packages/path-tools/src/knead/useKneadTool.ts
packages/path-tools/src/outlines/createOutlines.ts
packages/path-tools/src/outlines/createOutlinesAction.tsx
packages/path-tools/src/outlines/outlineStroke.ts
packages/path-tools/src/outlines/outlineStrokeAction.tsx
packages/path-tools/src/outlines/replaceWithPaths.ts
packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
packages/path-tools/src/overlays/showOverlay.ts
packages/path-tools/src/pathCommands/cutJoin.ts
packages/path-tools/src/pathCommands/joinAnchorData.ts
packages/path-tools/src/pathCommands/livePathEdit.ts
packages/path-tools/src/pathCommands/pieceOrigins.ts
packages/path-tools/src/pathCommands/simplifyOffset.ts
packages/path-tools/src/pathEffects/actions.ts
packages/path-tools/src/pathEffects/effectForms.ts
packages/path-tools/src/pathEffects/hiding.ts
packages/path-tools/src/pathEffects/params.ts

<!-- done: 5 findings, files read: 17 -->
