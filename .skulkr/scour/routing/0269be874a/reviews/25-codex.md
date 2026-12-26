## A capability selector can hide a real route conflict
- where: packages/routing/src/eligibility/exclusive.ts:154 (capabilityTerms)
- scenario: Spread a route's existing capability exclusion together with a new inclusion, producing `{ capability: { not: 'scene.edit', in: ['scene.edit'] } }`. The selector type accepts both keys. Eligibility checks inclusion first, so this route and one requiring `scene.edit` can both run. The conflict check treats the mixed selector as an exclusion and reports the pair as exclusive.
- evidence: read
- severity: medium
- fix: packages/routing/src/eligibility/rule.ts
- size: design
- cause: overlapping selector variants with inconsistent precedence
- confidence: sure

## Republished selection can change without a React update
- where: packages/routing/src/ambient/SelectionContext.tsx:39 (publishedOf)
- scenario: A consumer calls `publishSelection(ids)`, then reuses its mutable selection buffer by replacing one id and calls `publishSelection(ids)` again. The content string changes and the claim store emits, but the provider memoizes its context on the same ids and kinds references. A memoized selection count or list can stay stale even after the publish. Published content should update consumers and stay stable between publishes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: claims retain caller-owned arrays as snapshots
- confidence: sure

## Pointer readers can silently write through to the store
- where: packages/routing/src/ambient/PointerContext.tsx:49 (createPointerStore)
- scenario: A paste consumer reads `getDropPoint()` and rounds its world coordinates in place for grid snapping. The types permit this directly. It overwrites the store's live position without an emission or version change, so other readers see the rounded location while subscribers can still show the old one. The store's returned position should be a read-only snapshot.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: mutable external-store snapshot type
- confidence: sure

## Content-box measurement includes space occupied by scrollbars
- where: packages/routing/src/viewport/clientToCanvas.ts:54 (contentBoxOf)
- scenario: Measure an `overflow-y: scroll` host with a 300 px border box, no padding or borders, and a 15 px non-overlay scrollbar. The function returns 300 px where the available content width is 285 px. `useElementSize` observes that smaller box but discards the observer's measurement and can keep reporting 300 px, so content fitted to its result is too wide.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/useElementSize.ts
- size: function
- cause: border-box subtraction ignores scrollbar gutters
- confidence: sure

## A child-only mount or replacement leaves the size hook watching the wrong element
- where: packages/routing/src/viewport/useElementSize.ts:52 (elementSizeStore)
- scenario: A parent calls `useElementSize(ref)` and passes the object ref to a child that renders its host after loading, such as content revealed by a child Suspense boundary. The child can attach the ref without rendering the parent. The initial subscription observes no element and only the parent's layout effect checks the ref again. The reported size stays unmeasured until an unrelated parent render. A child-only replacement likewise leaves the previous observer in place.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref changes are sampled only on the hook owner's commits
- confidence: sure

## Layout measurement discards known offset sizes when a client rect omits dimensions
- where: packages/routing/src/viewport/clientToCanvas.ts:25 (layoutBoxOf)
- scenario: Pass a supported `ShownElement` adapter exposing `offsetWidth: 300` and `offsetHeight: 150` with a position-only client rect. The layout helper has both known sizes, but `layoutBoxOf` substitutes zero for each omitted client dimension and returns 0 × 0. It should use the available layout dimensions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absent client dimensions are treated as measured zeros
- confidence: sure

## Canvas coordinates run in the wrong direction under a mirrored ancestor
- where: packages/routing/src/viewport/clientToCanvas.ts:75 (clientToCanvas)
- scenario: A host mirrors a 200 px canvas with `scaleX(-1)`. Ten client pixels from the left edge correspond to local x = 190. The scale derived from the bounding rect is positive, so routing maps the pointer to x = 10. The inverse helper makes the same orientation error when placing an overlay.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: design
- cause: a bounding-box ratio loses axis orientation
- confidence: sure

## A scaled SVG reports its client size as its layout size
- where: packages/routing/src/viewport/clientToCanvas.ts:21 (layoutBoxOf)
- scenario: Place a root `<svg style="width: 200px; height: 100px">` under an ancestor with `scale(2)`. SVG is an explicitly documented input, but it exposes no `offsetWidth` or `offsetHeight`. The scale calculation defaults to 1, so the content box reports 400 × 200 and a point 100 client pixels inside maps to 100 CSS pixels instead of 50.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: function
- cause: scale inference requires HTML offset dimensions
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
