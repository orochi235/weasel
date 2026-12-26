## Capability selectors can accept two tests and silently ignore one
- where: packages/routing/src/eligibility/rule.ts:100 (checkCapability)
- scenario: A binding declares `{ capability: { in: ['scene.edit'], not: 'text.edit' } }`. The union accepts the two known properties. In a mode allowing both tags, evaluation passes by taking the `in` branch and dropping the prohibition. The exclusivity checker takes the `not` branch for the same value and can suppress a conflict with a binding requiring `text.edit`. The selector type should require one form, so callers express both tests with `all`.
- evidence: read
- severity: medium
- fix: packages/routing/src/eligibility/exclusive.ts
- size: design
- cause: overlapping capability object variants
- confidence: sure

## Conflict detection misses complementary singleton capability tests
- where: packages/routing/src/eligibility/exclusive.ts:157 (capabilityTerms)
- scenario: Two bindings share a gesture and use `{ capability: { in: ['scene.edit'] } }` and `{ capability: { not: 'scene.edit' } }` to handle opposite permission states. The conflict checker cannot establish exclusivity because it drops the singleton `in` requirement. The bindings can never be eligible together.
- evidence: read
- severity: low
- size: function
- cause: singleton disjunction treated as having no required tag
- confidence: sure

## Mutating a returned pointer position bypasses change notification
- where: packages/routing/src/ambient/PointerContext.tsx:49 (createPointerStore)
- scenario: A consumer gets the current position, adjusts its world coordinates by snapping them, and republishes via `set`. The returned object is the store's snapshot and its types permit the edit. The mutation changes the stored position immediately, and `set` sees equal coordinates, so the version and React subscribers stay unchanged. The snapshot should be immutable or the imperative read should give the caller an owned value.
- evidence: read
- severity: medium
- size: design
- cause: writable snapshot returned by reference
- confidence: sure

## A mode selector can silently discard its inclusion list
- where: packages/routing/src/eligibility/rule.ts:93 (checkMode)
- scenario: A host builds a binding rule with `{ mode: { in: ['normal', 'review'], not: 'review' } }`. The mode union accepts both properties, but the evaluator uses only `not`, so the binding is eligible in an unrelated mode such as `present`. The type should require a single form and let the caller use `all` to combine tests.
- evidence: read
- severity: low
- size: design
- cause: overlapping mode object variants
- confidence: sure

## Scaled SVG surfaces receive client distances as layout distances
- where: packages/routing/src/viewport/clientToCanvas.ts:21 (layoutBoxOf)
- scenario: Put the SVG surface used by `apps/site/demos/RoutingDemo.tsx` inside an ancestor with `scale(0.5)`. A point 100 layout pixels from the SVG's left edge arrives 50 client pixels from it, and `clientToCanvas` returns 50. A root SVG lacks the offset dimensions `shownLayoutOf` needs to detect the scale, so the viewport and input coordinates disagree.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: function
- cause: scale inference depends on HTMLElement offset dimensions
- confidence: sure

## Mirrored canvases map pointer positions from the wrong edge
- where: packages/routing/src/viewport/clientToCanvas.ts:76 (clientToCanvas)
- scenario: Apply `scaleX(-1)` to an ancestor of a 200px canvas. A pointer over content at local x=20 is 180 client pixels from the bounding rectangle's left edge, so the conversion returns 180 and picks on the opposite side. The reverse conversion places overlays on the wrong side for the same reason.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: design
- cause: unsigned bounding-box ratio loses the mapped origin and axis direction
- confidence: sure

## Element size includes space occupied by classic scrollbars
- where: packages/routing/src/viewport/useElementSize.ts:41 (elementSizeStore)
- scenario: Measure a 300px border-box scroll pane with no borders or padding and a 15px classic vertical scrollbar. The hook returns 300px while the content box is 285px. When overflow first causes the scrollbar to appear, the content-box observer can report the change, but re-reading the unchanged border box returns the old width and subscribers never see the loss of usable space.
- evidence: read
- severity: medium
- size: function
- cause: border-box reconstruction ignores the scrollbar gutter
- confidence: sure

## Element-size observation can stay attached to a previous ref target
- where: packages/routing/src/viewport/useElementSize.ts:46 (elementSizeStore)
- scenario: A parent measures a ref that a child attaches to its active pane. The child switches the ref between two mounted panes using its own state, while the parent does not render. The hook keeps the previous pane's size and still measures that pane on resize callbacks. The replacement is never watched until a separate parent render.
- evidence: read
- severity: medium
- size: design
- cause: ref changes detected only during the measuring component's commits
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

<!-- done: 8 findings, files read: 19 -->
