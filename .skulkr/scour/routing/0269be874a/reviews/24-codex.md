## A capability selector can hide a real binding conflict
- where: packages/routing/src/eligibility/exclusive.ts:157 (capabilityTerms)
- scenario: A selector assembled from `const cap = { in: ['scene.edit'] as const, not: 'scene.edit' as const }` passes the declared type as `{ capability: cap }`. In a mode that allows `scene.edit`, both it and `{ capability: 'scene.edit' }` evaluate true. The conflict checker calls them exclusive because it interprets the first selector as forbidding the tag.
- evidence: read
- severity: medium
- fix: packages/routing/src/eligibility/rule.ts
- size: design
- cause: overlapping capability variants with different precedence in the evaluator and prover
- confidence: sure

## Editing a pointer snapshot bypasses its change notification
- where: packages/routing/src/ambient/PointerContext.tsx:48 (createPointerStore)
- scenario: A consumer reads `store.get()`, adjusts its `world.x` to snap a drop point, and calls `store.set(pos)` to publish the adjustment. The read returns the store's own writable object, so the adjustment has already changed the snapshot and `set` skips both notification and the version increment. Other readers can keep rendering the old position.
- evidence: read
- severity: medium
- size: design
- cause: mutable public type for an external store's shared snapshot
- confidence: sure

## Canvas coordinate conversion leaves ancestor scale in SVG coordinates
- where: packages/routing/src/viewport/clientToCanvas.ts:23 (layoutBoxOf)
- scenario: Pass an outer SVG laid out at 200 × 100 CSS pixels under an ancestor with `scale(2)` to the documented canvas/SVG box helpers. The SVG has no offset dimensions, so `shownLayoutOf` supplies scale 1 and the layout box reads 400 × 200. A client point 100 pixels from the SVG's left edge maps to local x=100 instead of x=50. The labkit loupe already compensates for this case in its own SVG measurement path.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: function
- cause: missing SVG layout dimensions in the scale calculation
- confidence: sure

## Element size keeps measuring an old ref target when only the child commits
- where: packages/routing/src/viewport/useElementSize.ts:52 (elementSizeStore.follow)
- scenario: A parent calls `useElementSize(ref)` and passes the ref to a child that uses local state to replace a 200px div with a 400px div. React updates the ref in the child commit while the parent and its layout effect can stay idle. The observer stays attached to the original div, and even a resize delivery for the removed div measures the old element. The reported size can stay stale until an unrelated parent commit.
- evidence: read
- severity: medium
- size: design
- cause: ref changes outside the measuring component's commits are invisible to its subscription
- confidence: sure

## Element size reports the scrollbar gutter as usable content
- where: packages/routing/src/viewport/useElementSize.ts:41 (elementSizeStore.measure)
- scenario: Observe a 300px-wide div without padding or border on a system with classic scrollbars. Its contents grow and a 15px vertical scrollbar appears. The content-box observer can report the new 285px width, but the hook discards its measurement and recomputes 300px from the border box, so a consumer sizing its drawing to the content still sees 300px.
- evidence: read
- severity: low
- size: function
- cause: deriving observed content size from the border box without subtracting scrollbar space
- confidence: sure

## Selection API documents a range order the implementation does not use
- where: packages/routing/src/vocabulary.ts:52 (SelectionApi.applyClick)
- scenario: In a scene with paint order A, B, C, set the selection to C, A, then Shift-click C without a `between` callback. The documented selection-order walk would contain A and C. Editing's `createSelection` walks the scene's render order and includes B as well. A standalone `useSelection` without a configured order instead replaces the selection with C.
- evidence: read
- severity: low
- size: line
- cause: stale fallback-order documentation
- confidence: sure

## Files read

packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
packages/routing/src/dlog.ts
packages/routing/src/eligibility/deviceProfile.ts
packages/routing/src/eligibility/exclusive.ts
packages/routing/src/eligibility/index.ts
packages/routing/src/eligibility/rule.ts
packages/routing/src/eligibility/rule.typetest.ts
packages/routing/src/eligibility/ruleCtx.ts
packages/routing/src/index.ts
packages/routing/src/ingestion/ingestItems.ts
packages/routing/src/internal.ts
packages/routing/src/kitSettings.ts
packages/routing/src/pbt.fixture.ts
packages/routing/src/react.ts
packages/routing/src/testing/registerAction.tsx
packages/routing/src/viewport/clientToCanvas.ts
packages/routing/src/viewport/useElementSize.ts
packages/routing/src/vocabulary.ts

<!-- done: 6 findings, files read: 19 -->
