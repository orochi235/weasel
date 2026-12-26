## A pointer reader can change the stored position without notifying subscribers
- where: packages/routing/src/ambient/PointerContext.tsx:47 (createPointerStore)
- scenario: A consumer reads the pointer with `get()` and offsets the returned point in place to position a paste or overlay. The declared return type permits this. The next reader sees the offset, subscribers never hear it, and the version still identifies the old publication. Reads should preserve the published snapshot until the next set.
- evidence: read
- severity: medium
- size: design
- cause: mutable snapshot exposed by reference
- confidence: sure

## Publishing a reused selection array changes the snapshot before the next publish
- where: packages/routing/src/ambient/SelectionContext.tsx:39 (publishedOf)
- scenario: A command palette keeps a mutable array of selected IDs and calls the documented `publishSelection(ids)` method. Pushing a second ID into that array while preparing the next selection changes consumers' existing `selection` immediately, even before the next publish and with no render. The provider should keep the last published content until a new write.
- evidence: read
- severity: medium
- size: line
- cause: stored content key paired with aliased arrays
- confidence: sure

## Mixed mode or capability operators silently drop a constraint
- where: packages/routing/src/eligibility/rule.ts:12 (Selector)
- scenario: A consumer writes `{ mode: { in: ['normal', 'text'], not: 'text' } }` or `{ capability: { in: ['scene.edit'], not: 'text.edit' } }`. The object unions accept both keys. The mode check ignores `in`, admitting other modes, while the capability check ignores `not`, admitting modes with text editing. The types should reject these mixed forms so callers spell the conjunction with `all`.
- evidence: read
- severity: medium
- size: design
- cause: operator unions lack mutually exclusive keys
- confidence: sure

## An element-size hook misses ref changes committed by a child alone
- where: packages/routing/src/viewport/useElementSize.ts:52 (elementSizeStore.follow)
- scenario: A parent measures a ref it passes to a child. The child mounts or replaces the referenced element after its own state update. The parent's layout effect does not run, and the observer still watches the old element or nothing. The parent can indefinitely see the old size or `measured: false` even while the new element is visible.
- evidence: read
- severity: medium
- size: design
- cause: ref changes only checked on a measuring component's commit
- confidence: sure

## Element-size measurements include space occupied by classic scrollbars
- where: packages/routing/src/viewport/useElementSize.ts:41 (elementSizeStore)
- scenario: Measure a 200px-wide scroll container with no padding or border on a system with a 15px classic vertical scrollbar. The hook reports 200px even though its available content width is 185px. When overflow first adds the scrollbar, the content-box observer can report a resize, but the hook discards the entry and remeasures the unchanged outer box.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/clientToCanvas.ts
- size: function
- cause: content size inferred from border box without accounting for scrollbar space
- confidence: sure

## Client coordinates on a mirrored canvas land on the opposite side from the pointer
- where: packages/routing/src/viewport/clientToCanvas.ts:23 (layoutBoxOf)
- scenario: Put an unpadded 200px canvas inside a wrapper with `scaleX(-1)`. Ten pixels from its visual left edge maps to canvas x=10 because the rect yields a positive width and the origin is the visual left edge. The drawn point there is x=190. The inverse also places an overlay on the wrong side.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: design
- cause: bounding-box scale loses axis direction
- confidence: sure

## A scaled SVG viewport maps input in client pixels
- where: packages/routing/src/viewport/clientToCanvas.ts:23 (layoutBoxOf)
- scenario: Pass a 200px-wide root SVG inside a half-scale stage to the documented content-box mapping. SVG has no `offsetWidth`, so the scale helper returns 1. An input 50 client pixels from the left maps to 50 instead of 100 SVG viewport CSS pixels.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: function
- cause: layout scale relies on HTML offset dimensions for SVG
- confidence: sure

## Capability list spelling changes whether a route conflict is reported
- where: packages/routing/src/eligibility/exclusive.ts:168 (capabilitiesExclusive)
- scenario: Two bindings for the same gesture are gated on `{capability: {in: ['scene.edit']}}` and `{capability: {not: 'scene.edit'}}`. They cannot both run, but the conflict check without a mode inventory can warn because the prover drops the first rule's entire list. Spelling the same gate as `{capability: 'scene.edit'}` suppresses the warning.
- evidence: read
- severity: low
- size: function
- cause: capability alternatives discarded before checking a forbidden tag
- confidence: sure

## The selection API documents a different range order and modifier precedence
- where: packages/routing/src/vocabulary.ts:45 (SelectionApi.applyClick)
- scenario: With Cmd as extend and Shift as range, a Cmd+Shift click ranges because the shared selection policy gives the range key priority. Without `between`, editing's default range can include unselected nodes between the endpoints in scene paint order. The API description puts extend first and says the fallback walks the selection's own order.
- evidence: read
- severity: low
- size: line
- cause: contract text drifted from the shared selection policy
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

<!-- done: 9 findings, files read: 19 -->
