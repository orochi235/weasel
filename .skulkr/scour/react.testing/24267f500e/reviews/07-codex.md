## Moving a kept element leaves its new siblings interactive
- where: packages/react/src/inertOutside.ts:38 (inertOutside)
- scenario: Open a modal, then move its kept element into a sibling wrapper while it remains open. The observer releases inert on the wrapper when it notices the move, but never observes or settles the wrapper's children. Existing and newly inserted siblings inside the wrapper remain interactive while the modal is open.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: ancestor chain captured only at setup
- confidence: sure

## A dotted settings key overwrites a distinct nested setting
- where: packages/react/src/kitSettings.ts:44 (flatten)
- scenario: Create a typed store with both `a: { b: 2 }` and `'a.b': 1` in that order, the collision shown in the path type's own documentation. Getting the advertised nested path `a.b` returns 1 instead of 2 because the override type still accepts the dotted key and flattening writes both to the same entry.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: type-level path exclusion missing from flattening
- confidence: sure

## A paint requested by an update can run before another due update
- where: packages/react/src/scheduledFrame.ts:75 (runUpdate)
- scenario: An already-requested paint drains two updates on its clock. The first update requests a second paint. Its finally block immediately runs the second paint, which sees that updates are already being drained and skips the drain. This paint sees state before the second update, while the original paint sees state after it. Both same-frame paints should see the completed updates.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: paint queue drains on return from each individual update
- confidence: sure

## renderWithKeys can press an existing canvas in a reused container
- where: packages/react/src/testing/giveKeys.ts:32 (renderWithKeys)
- scenario: Render a canvas into a custom Testing Library container, then call renderWithKeys with the same container and a view that keeps that canvas and mounts a second one. The first in-container query picks the existing canvas and gives it keyboard scope, although the helper promises to press a canvas this render mounted.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: pre-render membership only checked on the portal fallback
- confidence: sure

## baselineOf can measure text in a hidden preceding element
- where: packages/react/src/testing/baselineOf.ts:8 (baselineOf)
- scenario: Measure a paragraph containing a hidden label followed by its visible text. The TreeWalker accepts the hidden label's text, and the probe under the hidden ancestor has an empty bounding rect. The returned zero is unrelated to the baseline of the first character drawn.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: first nonblank text is assumed to have a layout box
- confidence: sure

## domResidue misses text moved across an element sibling
- where: packages/react/src/testing/domResidue.ts:19 (walk)
- scenario: A teardown moves an existing text node from before a span to after it without changing any contents or attributes. The snapshot still has the same parent text, span text and element index, although the document renders the two pieces in the opposite order.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: text and element sibling order serialized independently
- confidence: sure

## Leak-probe observation prevents real resize and intersection delivery
- where: packages/react/src/testing/leakProbe.ts:376 (watchObservers)
- scenario: Watch a real same-origin browser iframe that provides ResizeObserver and IntersectionObserver, then mount a component that responds to iframe layout or visibility changes. The wrappers extend the inert stand-in even in that window, so neither observer ever calls back. The component takes a different path under the probe, which can hide registrations it would otherwise make.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: stand-in selected without checking native observer availability
- confidence: sure

## Closing a watched window leaves its callbacks reported and flushable
- where: packages/react/src/testing/leakProbe.ts:268 (watchTimer)
- scenario: Schedule a timeout or frame in a watched same-origin popup, then close the popup as part of teardown. Its browser callbacks can no longer fire, but live still reports them and flush manually invokes them, potentially running component code against the closed window.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: clock records and flush ignore the owning window's lifetime
- confidence: sure

## The probe reports a duplicate of a preexisting listener as a leak
- where: packages/react/src/testing/leakProbe.ts:189 (watchListeners)
- scenario: Register a shared window callback before installing the probe, then add the same callback again with the same event type and capture phase. The browser leaves the original registration alone, but the probe creates a new live record and reports growth even though no registration was added.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: listener deduplication sees only registrations made after installation
- confidence: sure

## Abort bookkeeping can outlive the native listener
- where: packages/react/src/testing/leakProbe.ts:222 (watchListeners)
- scenario: Register an abort handler on a shared signal that calls stopImmediatePropagation, then add a window listener using that signal. Aborting still removes the window listener through the platform's abort steps, but prevents the probe's later abort handler from dropping the record. The media-list stand-in uses the same abort-event bookkeeping and can also retain a removed subscription.
- evidence: read
- severity: low
- fix: packages/react/src/testing/mediaList.ts
- size: design
- cause: tracking depends on propagation of the public abort event
- confidence: sure

## A kept element inside a shadow root leaves the rest of the page interactive
- where: packages/react/src/inertOutside.ts:41 (inertOutside)
- scenario: Mount a dialog directly under a custom element's shadow root and pass its overlay element to inertOutside with the default body root. The ancestor walk stops immediately because the overlay's parent is a ShadowRoot, which is not a parentElement. Shadow siblings and the rest of the document are never made inert.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: ancestor walk never crosses a shadow root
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

<!-- done: 11 findings, files read: 26 -->
