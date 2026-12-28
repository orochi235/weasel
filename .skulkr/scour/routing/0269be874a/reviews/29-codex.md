## Symmetric scrollbar gutters shift the canvas input origin
- where: packages/routing/src/viewport/clientToCanvas.ts:64 (gutterOf)
- scenario: Put a canvas drawing surface or a scroller measured through contentBoxOf in a layout using classic 15px scrollbars and give the measured element `scrollbar-gutter: stable both-edges`. Its client width excludes both 15px gutters, and its clientLeft includes only the left one. gutterOf sees the left inset and puts the full 30px on the left. The reported content width can still be right, but clientToCanvas maps the content's visible left edge to x = -15 instead of 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: combined gutter width assigned to one edge
- confidence: sure

## Measuring an inline element returns its fragment bounds and misses text reflows
- where: packages/routing/src/viewport/useElementSize.ts:41 (elementSizeStore.measure)
- scenario: Attach the public hook's HTMLElement ref to an ordinary non-replaced inline span. The initial reading uses contentBoxOf, which starts from the union of its laid-out client rectangles. The result is a nonzero width and height even though the content box observed by ResizeObserver is empty. Changing the label or wrapping it onto another line also leaves the initial size in state, since the observer's box stays empty and follow skips the unchanged ref.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fragment bounds used for an element with no observable content box
- confidence: sure

## Revealing a suspended selection publisher discards a newer manual selection
- where: packages/routing/src/ambient/SelectionContext.tsx:140 (usePublishSelection)
- scenario: Mount a publisher under Suspense and hide it by suspending after it publishes A. While the fallback is visible, call publishSelection(B) from a sibling of the boundary, then reveal the publisher with the same ids and kinds. React reconnects its layout effects. useClaim keeps A's original claim and does not republish it, but the last effect still calls dropByHand. The visible selection reverts to A even though B was the most recent publish.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: manual claim cleared on effect reconnect without a publisher write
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

<!-- done: 3 findings, files read: 19 -->
