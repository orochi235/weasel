## Moving a kept element into a new wrapper leaves the wrapper inert
- where: packages/react/src/inertOutside.ts:46 (inertOutside)
- scenario: Keep a dialog under a wrapper with a sibling wrapper, then move the dialog into the sibling wrapper. The root has no child-list change, so the sibling wrapper keeps its inert claim and disables the dialog. The old wrapper can stay interactive after the move.
- evidence: read
- severity: medium
- size: design
- cause: Observed ancestor paths are captured once.
- confidence: sure

## Dotted override keys overwrite the nested settings they collide with
- where: packages/react/src/kitSettings.ts:40 (flatten)
- scenario: Create a store with a typed schema containing both `a: { b: number }` and `'a.b': string`. With overrides `{ a: { b: 2 }, 'a.b': 'wide' }`, the valid nested read `get('a.b')` returns a string despite its declared number type. The path type excludes the dotted key, so that key should never supply the nested leaf.
- evidence: read
- severity: low
- size: line
- cause: Flattening ignores the dotted-key exclusion in the path type.
- confidence: sure

## Paint requested by the first update runs before other updates on the same frame
- where: packages/react/src/scheduledFrame.ts:67 (runUpdate)
- scenario: Queue a paint and two update loops on one clock, in that order. The first update requests a separate paint. The scheduled paint drains both updates, but the first update immediately runs its requested paint before the second update executes. The two paints can observe different states despite the update-before-paint contract.
- evidence: read
- severity: medium
- size: design
- cause: Paints drain at the end of an individual update.
- confidence: sure

## DOM residue misses text moved across an element sibling
- where: packages/react/src/testing/domResidue.ts:18 (walk)
- scenario: A component leaves a text node on the other side of an inline icon in a persistent live region. Both `Saved <b>✓</b>` and `<b>✓</b>Saved ` produce the same snapshot even though the content reads in a different order.
- evidence: read
- severity: low
- size: function
- cause: Element positions and direct text are serialized independently.
- confidence: sure

## Baseline measurement selects text in a hidden child
- where: packages/react/src/testing/baselineOf.ts:8 (baselineOf)
- scenario: Measure a label such as `<label><span hidden>Old</span>New</label>`. The first nonblank text node is inside the hidden span, where the inserted marker has a zero rect. The function returns zero instead of the baseline of the label's first drawn text.
- evidence: read
- severity: low
- size: function
- cause: The text walk tests content without testing whether it has layout.
- confidence: sure

## A stopped abort event leaves a false listener leak
- where: packages/react/src/testing/leakProbe.ts:222 (watchListeners)
- scenario: Register an abort handler that calls stopImmediatePropagation, then use the same signal for a window listener. Aborting removes the window listener through the signal's native abort steps, but the probe's later abort handler never runs and live() still reports the listener.
- evidence: read
- severity: low
- size: function
- cause: Tracking depends on propagation of a public abort event.
- confidence: sure

## Fixed positioning treats a transformed inline span as a containing block
- where: packages/react/src/containingBlock.ts:11 (holdsFixed)
- scenario: A fixed overlay sits inside a plain inline span with `transform: translateX(10px)`. A non-replaced inline box cannot be transformed and does not establish the fixed containing block through transform. The helper reports that it does, so overlay frame lookup can use the span's rect in place of the viewport.
- evidence: read
- severity: medium
- size: function
- cause: Property checks ignore whether the box is transformable.
- confidence: sure

## Imported CSS silently disappears on the constructed-sheet path
- where: packages/react/src/adoptCss.ts:35 (placeCss)
- scenario: Pass stylesheet text beginning with a valid `@import url("/theme.css");` to adoptCss in a browser with constructed sheets. CSSStyleSheet.replaceSync drops the import, so the theme rules never load. The style-element fallback keeps the same import and loads it. The same divergence applies when write replaces the sheet text.
- evidence: read
- severity: low
- size: function
- cause: Constructed sheets reject imports accepted by style elements.
- confidence: sure

## A keep element outside the explicit inert root can disable unrelated page content
- where: packages/react/src/inertOutside.ts:40 (inertOutside)
- scenario: Pass a modal mounted in a body portal and supply an app subtree as root. The modal's parent walk never reaches the supplied root. The function walks up to the document element and can mark the app and other body siblings inert, even though its contract scopes changes to descendants of root.
- evidence: read
- severity: medium
- size: function
- cause: The ancestor walk has no containment check.
- confidence: sure

## Direct ambient-window calls bypass parts of the leak probe in jsdom
- where: packages/react/src/testing/leakProbe.ts:448 (installLeakProbe)
- scenario: In the configured jsdom environment, a mounted component calls window.setInterval and forgets to clear it. The probe patches the separate test global's timer functions and marks the actual Window as watched without patching its timer methods. The interval escapes live(), flush(), and restore(), and watch(window) cannot add coverage.
- evidence: read
- severity: medium
- size: design
- cause: The global scope and the ambient window are deduplicated as if patching either patched both.
- confidence: sure

## A synchronous frame clock throws when used under the leak probe
- where: packages/react/src/testing/leakProbe.ts:302 (watchFrames)
- scenario: Install the probe over a test frame stub that calls the callback before returning a handle, the order supported by useScheduledFrame and exercised by useVisibleRaf's synchronous-clock tests. The wrapper reaches frames.delete(id) while id is still in its temporal dead zone and throws before the requested callback runs.
- evidence: read
- severity: low
- size: function
- cause: Callback cleanup assumes the request has already returned.
- confidence: sure

## An aborted media listener can prevent re-registering the same callback
- where: packages/react/src/testing/mediaList.ts:31 (mediaList)
- scenario: Set up an AbortSignal with an earlier handler that stops immediate propagation, add a change listener with that signal, and abort. Native removal detaches the wrapped callback, but the stub's own abort handler never removes the map entry. Re-adding the same callback without a signal is discarded as a duplicate, so subsequent media changes never reach it.
- evidence: read
- severity: low
- size: function
- cause: The duplicate check uses bookkeeping that can outlive native abort removal.
- confidence: sure

## The probe disables working browser resize and intersection observers
- where: packages/react/src/testing/leakProbe.ts:376 (watchObservers)
- scenario: Use the probe in a browser teardown test for a component that creates a subscription after its first ResizeObserver or IntersectionObserver delivery. The probe replaces the browser constructors with inert observers, so delivery and the subscription never happen, and the teardown check can pass without exercising the path that leaks.
- evidence: read
- severity: medium
- size: function
- cause: The missing-API stand-ins replace native observers unconditionally.
- confidence: sure

## The keyboard helper misses canvases portaled into shadow roots
- where: packages/react/src/testing/giveKeys.ts:30 (renderWithKeys)
- scenario: Render a React component that portals its only canvas into an open shadow root attached to the page. Neither the render container's query nor the document's query crosses the shadow boundary. The helper sends no press, leaving the new canvas without the keyboard activation the helper promises for a portaled canvas.
- evidence: read
- severity: low
- size: function
- cause: Canvas discovery only queries light DOM.
- confidence: sure

## A closed shadow slot is skipped when finding layout ancestors
- where: packages/react/src/elementRoots.ts:18 (laidOutIn)
- scenario: A custom element uses a closed shadow root with a scrolling wrapper around a slot for light-DOM content. A slotted target's public assignedSlot is null because the slot belongs to a closed root. The layout climb goes straight to the host and layoutRootsOf omits the shadow root. useNearViewport therefore misses scroll events in that wrapper while it relies on its fallback listeners.
- evidence: read
- severity: low
- size: design
- cause: Layout traversal assumes every slot assignment is publicly readable.
- confidence: sure

## Changing the overlay marker in place leaves stale inert state
- where: packages/react/src/inertOutside.ts:54 (inertOutside)
- scenario: While a modal is active, an existing sibling after it gets data-weasel-overlay on a React update without being mounted or moved. It keeps the existing inert claim even though the same element would be live if it had mounted with the marker. Removing the marker from a live overlay similarly fails to make it inert.
- evidence: read
- severity: low
- size: function
- cause: The observer watches child-list mutations only.
- confidence: sure

## The leak probe changes media-query answers in a real browser
- where: packages/react/src/testing/leakProbe.ts:388 (watchMedia)
- scenario: Install the probe for a browser teardown test and mount a component that subscribes to a window listener only when a width media query matches. The probe forces every media query to false and suppresses native change delivery. The matching branch never runs, so the test misses a listener the component would have registered.
- evidence: read
- severity: medium
- size: design
- cause: The missing-API matchMedia stub replaces the native implementation.
- confidence: sure

## Files read

packages/react/src/adoptCss.ts
packages/react/src/assignRef.ts
packages/react/src/claimAttribute.ts
packages/react/src/colorScheme.ts
packages/react/src/containingBlock.ts
packages/react/src/copyText.ts
packages/react/src/cssPx.ts
packages/react/src/elementRoots.ts
packages/react/src/index.ts
packages/react/src/inertOutside.ts
packages/react/src/kitSettings.ts
packages/react/src/media.ts
packages/react/src/pageStorage.ts
packages/react/src/pbt.fixture.ts
packages/react/src/reducedMotion.ts
packages/react/src/scheduledFrame.ts
packages/react/src/slowRecheck.ts
packages/react/src/test-seams.ts
packages/react/src/testing/abandonRender.tsx
packages/react/src/testing/baselineOf.ts
packages/react/src/testing/domResidue.ts
packages/react/src/testing/frameClock.ts
packages/react/src/testing/giveKeys.ts
packages/react/src/testing/hideable.tsx
packages/react/src/testing/leakProbe.ts
packages/react/src/testing/mediaList.ts

<!-- done: 17 findings, files read: 26 -->
