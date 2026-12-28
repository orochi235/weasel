## Revealing a hidden selection publisher erases a newer manual selection
- where: packages/routing/src/ambient/SelectionContext.tsx:140 (usePublishSelection)
- scenario: Hide a mounted canvas with React Activity, then publish a manual selection through the shared provider while it is hidden. Reveal the canvas with the same selection. Its existing claim keeps its place and does not publish, but the layout effect runs again and drops the manual selection. The manual selection should last until a canvas actually publishes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout effect replay treated as a new publish
- confidence: sure

## The pointer hook loses the receiver of a supplied store's methods
- where: packages/routing/src/ambient/PointerContext.tsx:102 (usePointerPosition)
- scenario: Pass a class instance implementing PointerContextValue to PointerContextProvider, with get() reading the instance's snapshot and subscribe() reading the instance's emitter. Rendering usePointerPosition passes those methods as bare callbacks. React calls them without the instance, so the hook throws instead of reading and following the supplied store.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbound interface methods
- confidence: sure

## Conflict checking treats different class-based selectors as equal
- where: packages/routing/src/eligibility/exclusive.ts:163 (rulesEqual)
- scenario: A caller implements a selector class with a prototype getter for focused, and supplies two fieldless instances via subclasses whose getters return true and false respectively. For { not: focusedTrue } versus focusedFalse, evaluation accepts both when unfocused, but rulesEqual compares only own enumerable entries, finds two empty objects, and rulesExclusive suppresses the conflict.
- evidence: read
- severity: low
- fix:
- size: function
- cause: structural comparison ignores inherited selector values
- confidence: sure

## A scrollbar gutter reserved on both sides shifts the mapped content origin
- where: packages/routing/src/viewport/clientToCanvas.ts:69 (gutterOf)
- scenario: Give a fixed-width workspace classic 15 px scrollbars and `scrollbar-gutter: stable both-edges`. Its client width excludes both 15 px gutters and its client-left inset includes one. The code assigns all 30 px to the left, so a point at the actual left edge of the content maps to x = -15 instead of x = 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gutter calculation assumes only one side can reserve space
- confidence: sure

## Moving a measured element out of an inert document leaves it unobserved
- where: packages/routing/src/viewport/useElementSize.ts:54 (elementSizeStore.follow)
- scenario: Measure an element in template content, then move the same DOM node into the live document while retaining its ref. The initial watch skipped the node because its owner document had no window. Even on the caller's next commit, tracking reconciliation sees the same element identity and skips both measurement and observer registration. The published size stays at the inert box's zero size after the element is laid out and resized.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize subscription keyed only by element identity
- confidence: sure

## Inline element measurements stay stale after their text changes
- where: packages/routing/src/viewport/useElementSize.ts:37 (elementSizeStore.measure)
- scenario: Measure an ordinary inline span containing a short label, then give it a much longer label. The first measurement reports its nonzero bounding-rect width as the content-box width. ResizeObserver does not report box changes for non-replaced inline elements, and the hook's commit reconciliation skips measurement for the same node. The hook continues reporting the old text width and also disagrees with the observer's empty content box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounding rect used where the observed content box is empty
- confidence: sure

## Removing stacked actions can leave an action registered in tests
- where: packages/routing/src/testing/registerAction.tsx:14 (RegisterActions)
- scenario: Use the helper to mount two descriptors for id A and one for B, then rerender with B alone. Duplicate registrations are supported by the action registry. Both A children get the same React key, so when reconciliation maps the old children by key to reuse B, the second A overwrites the first A in that map. The first A can miss effect cleanup and remain registered after both A descriptors were removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: React keys conflate distinct registrations with the same action id
- confidence: likely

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

<!-- done: 7 findings, files read: 19 -->
