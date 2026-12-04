## The guides layer never hears that `getGaps` changed, so a gap-only change does not repaint
- where: packages/guides/src/guides/layer.ts:73 (createGuidesLayer)
- scenario: a consumer feeds `matchSpacing`'s gaps through `getGaps` and clears them (e.g. on Escape or when a snap toggle is turned off) without any scene or guide change → the layer's only `subscribe` is `opts.subscribe` (guides), so the canvas keeps drawing the stale gap markers until something else repaints. `GuidesLayerOptions` offers no way to subscribe to gaps, unlike guides.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: function
- cause: subscription covers guides only
- confidence: likely

## `sameGuide` calls a guide with `span: undefined` different from the same guide without the key
- where: packages/guides/src/guides/sameGuide.ts:5 (sameGuide)
- scenario: store holds `{id, axis, offset}`; caller adds `{...g, span: undefined}` (e.g. built from an optional field) → key counts differ, so `addGuide` writes and emits a change, and `createAddGuideOp`/`createReplaceGuideOp` record an undo step instead of returning `'noop'`, although the guides are equal by the docstring's "field by field, `span` by its ends". Conversely `{..., span: undefined}` vs `{..., extra}` count as equal.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/sameGuide.ts
- size: line
- cause: compares own-key counts rather than the Guide fields
- confidence: sure

## Files read
packages/guides/src/guides/alignment/derive.ts
packages/guides/src/guides/alignment/finite.ts
packages/guides/src/guides/alignment/index.ts
packages/guides/src/guides/alignment/match.ts
packages/guides/src/guides/alignment/sceneBounds.ts
packages/guides/src/guides/alignment/spacing.ts
packages/guides/src/guides/alignment/types.ts
packages/guides/src/guides/index.ts
packages/guides/src/guides/layer.ts
packages/guides/src/guides/ops.ts
packages/guides/src/guides/sameGuide.ts
packages/guides/src/guides/types.ts
packages/guides/src/guides/useGuides.ts

<!-- done: 2 findings, files read: 13 -->
