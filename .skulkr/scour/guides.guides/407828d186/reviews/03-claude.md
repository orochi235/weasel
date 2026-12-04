## createGuidesLayer has no way to hear that `getGaps` changed, so spacing markers can stay on screen after the gaps clear
- where: packages/guides/src/guides/layer.ts:69 (createGuidesLayer)
- scenario: a consumer feeds `getGaps` from `matchSpacing` during a drag and empties the gaps on release. The layer's only `subscribe` is the guide store's (`opts.subscribe`). If nothing else repaints the canvas after the release, the last frame's gap markers stay drawn until some unrelated repaint. Guides have a subscribe hook so they repaint; gaps should too, or the option should accept a gaps subscription.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: function
- cause: repaint hook covers guides only
- confidence: likely

## sameGuide checks only `a`'s keys, so a guide with an extra field can count as equal to one with an explicit `span: undefined`
- where: packages/guides/src/guides/sameGuide.ts:5 (sameGuide)
- scenario: a = {id, axis, offset, span: undefined} and b = {id, axis, offset, label: 'x'} (a consumer guide carrying extra data) have the same key count. Every key of `a` compares equal (span is undefined on both), so it returns true. `useGuides.addGuide(b)` then leaves `a` in place, and `createAddGuideOp` returns 'noop'. The reverse order returns false, so the check is asymmetric.
- evidence: read
- severity: low
- size: line
- cause: key set not compared, only its length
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
