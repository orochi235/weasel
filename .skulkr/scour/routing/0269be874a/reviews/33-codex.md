## Revealing a selection publisher discards a manual selection
- where: packages/routing/src/ambient/SelectionContext.tsx:140 (usePublishSelection)
- scenario: A canvas inside Suspense publishes A. While its boundary shows a fallback, UI outside the boundary manually publishes B. When the canvas is revealed with the same selection A, useClaim keeps its existing claim without publishing again, but the layout effect runs again and releases B. B should remain visible until the canvas actually publishes.
- evidence: read
- severity: medium
- fix: packages/react/src/useClaim.ts
- size: function
- cause: manual claim release runs on effect setup instead of an actual publisher write
- confidence: sure

## Pointer subscribers lose the receiver of a supplied store
- where: packages/routing/src/ambient/PointerContext.tsx:101 (usePointerPosition)
- scenario: Pass a type-correct store to PointerContextProvider whose get() returns this.current, or whose subscribe() uses this.listeners. The hook hands both methods to React as bare functions, so the first read or subscription throws. Reading the same store through usePointerContext().get() works.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbound methods from a structural store interface
- confidence: sure

## Rule proofs can discard tests supplied by class accessors
- where: packages/routing/src/eligibility/exclusive.ts:163 (rulesEqual), packages/routing/src/eligibility/exclusive.ts:88 (decideIn)
- scenario: A reusable selector class has a pure mode getter backed by a private field. Instantiate it for normal and draw. rulesExclusive(normal, { not: draw }) returns true because the two instances have no enumerable keys. Both rules pass in normal. Similarly, a selector class with a focused getter and no enumerable fields makes ruleCanHoldIn({ not: selector }, mode) return false even though the negation can hold. Evaluation reads the actual properties in both cases.
- evidence: read
- severity: low
- fix:
- size: function
- cause: proof inspects enumerable own keys while evaluation reads selector properties
- confidence: sure

## Rule descriptions display exclusions and lists that evaluation ignores
- where: packages/routing/src/eligibility/rule.ts:202 (describeValue)
- scenario: A host builds a mode selector as { in: ['normal'], not: undefined }, filling the optional exclusion from configuration. This typechecks and evaluates exactly like { in: ['normal'] }, but the inspector displays mode:in=normal,not=undefined instead of mode:in(normal). Top-level selector rendering already skips undefined keys.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nested descriptions count undefined values as present
- confidence: sure

## Symmetric scrollbar gutters shift the reported content origin
- where: packages/routing/src/viewport/clientToCanvas.ts:64 (gutterOf)
- scenario: Give a scroller with classic 15px scrollbars `scrollbar-gutter: stable both-edges`. The two gutters remove 30px from clientWidth and the near edge moves by 15px. gutterOf sees a near gutter and assigns all 30px to it. contentBoxOf reports its left edge 15px too far in, and clientToCanvas reports x = -15 at the actual content edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: total gutter width assigned wholly to one edge
- confidence: sure

## Inline elements report a size the content-box observer never updates
- where: packages/routing/src/viewport/useElementSize.ts:41 (elementSizeStore)
- scenario: Pass a ref to a normal inline span containing text. The first measurement reports the bounding rectangle of the text fragments as a nonzero content box. ResizeObserver reports an empty observed box for a non-replaced inline element, so it never announces the changes when that text wraps. The hook should agree with the observed content box.
- evidence: read
- severity: low
- fix: packages/routing/src/viewport/clientToCanvas.ts
- size: function
- cause: bounding rect used for elements without an observable content box
- confidence: sure

## The tap travel preference omits its effect on native context menus
- where: packages/routing/src/kitSettings.ts:28 (gestureKitSettingsSchema)
- scenario: A user increases tap travel to make multitouch tapping more forgiving. On a browser that delivers contextmenu without pointer identity, the dispatcher also uses the new distance to decide whether the menu belongs to a tracked press. For example, a menu 12px from a recent secondary release can now be consumed by that press when it previously passed through. The preference describes only multitouch tap travel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: one setting feeds two thresholds while its description names one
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

<!-- done: 7 findings, files read: 19 -->
