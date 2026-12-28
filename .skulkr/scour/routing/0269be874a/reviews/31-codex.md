## Revealing a hidden publisher clears a manual selection without a new publish

- where: packages/routing/src/ambient/SelectionContext.tsx:140 (usePublishSelection)
- scenario: A canvas publishes A, then a React Activity hides it while the selection provider stays visible. A toolbar calls publishSelection(B) while the canvas is hidden. Revealing the canvas with unchanged ids reconnects its layout effects. useClaim keeps the existing canvas claim and does not raise it, but the separate dropByHand effect releases B, exposing A even though the canvas did not publish again.
- evidence: read
- severity: medium
- fix: packages/react/src/useClaim.ts
- size: function
- cause: manual override cleanup runs on effect reconnection independently of a claim write
- confidence: sure

## An injected pointer store with instance methods loses its receiver

- where: packages/routing/src/ambient/PointerContext.tsx:101 (usePointerPosition)
- scenario: Pass a PointerContextValue implemented as a class with get() returning this.current into PointerContextProvider's documented store prop. usePointerContext().get() works, but usePointerPosition passes the bare get and subscribe methods to React, which invokes them without the store as receiver. The hook throws instead of returning the snapshot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detached calls to injected store methods
- confidence: sure

## Rule exclusivity can suppress a conflict when selectors inherit their tests

- where: packages/routing/src/eligibility/exclusive.ts:163 (rulesEqual)
- scenario: A host shares named rules through classes with read-only prototype getters, one returning true for focused and one returning false. Both instances typecheck as Rule and have no enumerable own fields. In an unfocused context, both the negation of the first instance and the second instance pass evaluate. rulesEqual equates the leaves by their empty own entries, so rulesExclusive returns true and can suppress a binding conflict.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the prover compares own enumerable properties while evaluation reads inherited selector fields
- confidence: sure

## Mode analysis treats inherited non-mode tests as always true

- where: packages/routing/src/eligibility/exclusive.ts:90 (decideIn)
- scenario: A host declares a reusable focused selector as a class with a read-only focused getter returning true. Its negation passes evaluate while unfocused in any mode. decideIn sees no own fields in the rest object, decides the unnegated selector is always true, and ruleCanHoldIn rejects its negation for every mode.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rest destructuring drops inherited selector fields
- confidence: sure

## An observed ref can stay unwatched after its element is adopted into a live document

- where: packages/routing/src/viewport/useElementSize.ts:53 (elementSizeStore)
- scenario: A host puts an element from template.content into the tracked ref, then moves that same element into the live document and commits. watchResize skipped observing it in the template's inert document. useElementTracking detects the document change, but the size store ignores it because the element identity is unchanged. The hook can keep its pre-adoption zero size, including through subsequent resizes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observer reconciliation keys only on element identity
- confidence: sure

## An inline element reports its text bounds as a measured content box

- where: packages/routing/src/viewport/useElementSize.ts:39 (elementSizeStore)
- scenario: Pass a ref to a plain inline span containing text to useElementSize. contentBoxOf starts from the bounding rect of the inline fragments and returns a nonzero size, which the hook publishes as measured. ResizeObserver treats a non-replaced inline element as having a zero observed box and does not notify when its text reflows, so the hook returns a size that disagrees with the documented box and can go stale.
- evidence: read
- severity: low
- fix: packages/routing/src/viewport/clientToCanvas.ts
- size: function
- cause: bounding-rect fallback treats inline fragments as a measurable content box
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
