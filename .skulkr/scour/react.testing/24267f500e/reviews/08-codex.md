## Moving a kept element into a new wrapper leaves its siblings interactive
- where: packages/react/src/inertOutside.ts:38 (inertOutside)
- scenario: Start with a kept modal and a background wrapper as siblings under the root. Move the modal into that wrapper beside an existing background button. The root observer releases the wrapper's inert claim because it now contains the modal, but the wrapper was absent from the original parents set, so the button is never made inert and future children there go unwatched.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: observed ancestors computed only once
- confidence: sure

## Adding the overlay attribute to a later sibling leaves it inert
- where: packages/react/src/inertOutside.ts:46 (inertOutside)
- scenario: While a modal is kept, append an unmarked sibling after it and let the observer mark it inert. A subsequent render adds data-weasel-overlay to the same node. The observer only watches child lists, so the overlay stays inert even though settle would release it if called.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: overlay marker changes are unwatched
- confidence: sure

## A kept element outside an explicit root can inert unrelated page content
- where: packages/react/src/inertOutside.ts:39 (inertOutside)
- scenario: A dialog rendered in a body portal is passed to inertOutside with the canvas host as its explicit root. The ancestor walk never meets the host and reaches body and html, claiming siblings of the portal outside the requested root. The root argument is supposed to bound the operation.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unbounded ancestor walk on root mismatch
- confidence: sure

## System scheme treats the browser's default light match as an explicit light preference
- where: packages/react/src/colorScheme.ts:13 (systemColorScheme, useSystemColorScheme)
- scenario: In a browser where the user has expressed no color preference, prefers-color-scheme: light matches because the media feature includes no active preference in light. Both readers return light where their public contract promises the dark default. The media feature exposes no separate no-preference value, so the contract and behavior need to agree.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: light match conflates active and default preference
- confidence: sure

## A dotted override key can replace the value of a separate nested setting
- where: packages/react/src/kitSettings.ts:40 (flatten)
- scenario: A typed custom store with schema { a: { b: number }, 'a.b': string } accepts overrides { a: { b: 12 }, 'a.b': 'label' }. Its valid get('a.b') reads 'label' as a number. Excluding dotted keys from path generation leaves their entries free to overwrite genuine paths during flattening.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: ambiguous keys accepted by runtime flattening
- confidence: sure

## Paints requested by the first drained update run before later drained updates
- where: packages/react/src/scheduledFrame.ts:75 (runUpdate)
- scenario: Schedule an ordinary paint first, then updates A and B on the same clock. The ordinary paint drains A and B early. A requests another paint P and runUpdate immediately runs P with drainedAt already set. P sees A's changes without B's, whereas the ordinary paint sees both. All due updates are promised to precede paints on that clock.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: early paints flushed inside the update batch
- confidence: sure

## A size query container can be mistaken for an overlay's containing block
- where: packages/react/src/containingBlock.ts:19 (holdsFixed)
- scenario: An otherwise static ancestor uses only container-type: inline-size for responsive styling. In browsers implementing the current container-type semantics without implicit layout containment, fixed descendants continue to use the viewport or a qualifying outer ancestor. The helper returns true for the size container, so the UI overlay frame walk can use the wrong coordinate origin.
- evidence: read
- severity: medium
- fix: packages/react/src/containingBlock.test.ts
- size: line
- cause: obsolete implicit layout containment assumption
- confidence: likely

## Viewport tracking misses a slotted element's move into a different scroll root
- where: packages/react/src/elementRoots.ts:78 (trackElement)
- scenario: A mounted element watched by useNearViewport stays in the same light DOM tree while a child update assigns it to a slot in an open shadow root. Its physical roots and owner document are unchanged, and the assignment attribute alone does not trigger the child-list observer anyway. If the element stays clipped, the hook keeps its old scroll listeners and cannot recheck promptly when that new shadow tree scrolls.
- evidence: read
- severity: low
- fix: packages/react/src/useNearViewport.ts
- size: design
- cause: tracking physical roots without tracking slot assignment
- confidence: sure

## Closed-shadow slots omit their scroll root from viewport tracking
- where: packages/react/src/elementRoots.ts:19 (laidOutIn)
- scenario: Pass useNearViewport a light-DOM element distributed into a closed shadow root with a scrolling wrapper. The browser exposes null for its assignedSlot, so layoutRootsOf follows light-DOM parents and misses the shadow root. Scrolls there cannot trigger the fast geometry recheck for a clipped element.
- evidence: read
- severity: low
- fix: packages/react/src/useNearViewport.ts
- size: design
- cause: slot traversal depends on an externally visible assignedSlot
- confidence: sure

## The baseline probe can measure hidden text ahead of the visible label
- where: packages/react/src/testing/baselineOf.ts:8 (baselineOf)
- scenario: Measure an element containing a display:none span with text followed by a visible label. The walker picks the hidden text first, and the inserted probe has no rendered box, so the function returns zero instead of the label's baseline.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: text selection ignores rendered visibility
- confidence: sure

## The baseline probe skips nonbreaking spaces that occupy a line
- where: packages/react/src/testing/baselineOf.ts:19 (baselineOf)
- scenario: Measure text consisting of a nonbreaking space, a newline, then a label under white-space: pre-wrap. The nonbreaking space occupies the first line, but the probe skips it and the newline and reports the second line. A text node containing only nonbreaking spaces is rejected altogether.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: JavaScript whitespace classification used for CSS layout
- confidence: sure

## The DOM residue snapshot misses text moved across an inline child
- where: packages/react/src/testing/domResidue.ts:18 (walk)
- scenario: A teardown changes a host from text A followed by a bold B to bold B followed by text A. Its same element path and same concatenated own-text snapshot compare equal although the visible content order changed from AB to BA.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: text positions relative to elements are discarded
- confidence: sure

## Rendering into an existing container can give keys to a preexisting canvas
- where: packages/react/src/testing/giveKeys.ts:32 (renderWithKeys)
- scenario: Supply the container from a prior Testing Library render, with a canvas that React keeps during the update. renderWithKeys presses that canvas as soon as querySelector finds it, even though this call mounted none. Only the portal fallback checks the set taken before render.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: preexisting-canvas filter applied only to the fallback
- confidence: sure

## Leak probing disables real resize and intersection observer callbacks
- where: packages/react/src/testing/leakProbe.ts:376 (watchObservers)
- scenario: Install the probe in a real browser, or after a test supplies an observer stub with controllable deliveries. Mount a component that opens or updates something on its first observer entry. The probe replaces the constructor with an inert one, so the callback never runs and teardown is tested without the registrations that callback would create.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: inert observer constructors used unconditionally
- confidence: sure

## Leak probing replaces live media answers with constant false
- where: packages/react/src/testing/leakProbe.ts:388 (watchMedia)
- scenario: Install the probe in a browser at a width matching a component's responsive media query, or after installing the repository's matchMedia stub with that answer. The queried list now answers false and never changes, so the responsive branch and its registrations can be omitted from the teardown being checked.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: stand-in installed even when matchMedia already exists
- confidence: sure

## A media list made for a watched frame has the ambient window's EventTarget prototype
- where: packages/react/src/testing/leakProbe.ts:388 (watchMedia)
- scenario: Watch a same-origin iframe and obtain a list through its window.matchMedia. The component uses the frame's EventTarget constructor to classify a media subscription target. The list fails that check because mediaList constructs an ambient EventTarget, so the component can take a different path under the probe.
- evidence: read
- severity: low
- fix: packages/react/src/testing/mediaList.ts
- size: function
- cause: stand-in created in the ambient realm
- confidence: sure

## A listener removed by abort can still be reported as a leak
- where: packages/react/src/testing/leakProbe.ts:220 (watchListeners)
- scenario: An AbortController has an earlier abort handler that stops immediate propagation. A window listener registered with its signal is removed natively during abort, before abort event delivery. The probe's later abort handler never runs and live() continues to report the removed listener.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: native abort steps inferred from delivery of an abort event
- confidence: sure

## A stopped abort event leaves an aborted listener counted by the media stub
- where: packages/react/src/testing/mediaList.ts:49 (mediaList)
- scenario: A signal already has an abort handler that stops immediate propagation. Add a media change listener with that signal and abort it. The wrapped native listener is removed through the signal option, but remove never updates the stub's bookkeeping. The subscription remains reported and re-registering that callback with a fresh signal is ignored as a duplicate.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: subscription bookkeeping relies on a cancelable delivery path
- confidence: sure

## Timer callbacks lose their window receiver under the probe
- where: packages/react/src/testing/leakProbe.ts:274 (watchTimer)
- scenario: Code schedules a normal function that reads the scheduling window through this, for example a callback declared with this: Window that reads this.document. A browser timer supplies its window, including for a watched iframe. The probe calls the function bare in both the native and flush paths, so a strict callback receives undefined and throws.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: callback invoked without the native receiver
- confidence: sure

## A substituted animation-frame clock can cancel a pending native frame with the same handle
- where: packages/react/src/testing/frameClock.ts:97 (wrapGlobals)
- scenario: A test uses the supported request-only stub while a native frame is pending. Its request stub returns numbered handles, as the queued stubs in renderSettled.test.tsx do. Canceling a stub frame whose handle matches the native one first drops the stub callback, then calls the standing canceller with the same handle and cancels the unrelated native frame.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: stub cancellation forwarded into another handle pool
- confidence: sure

## Closing a watched frame leaves its canceled callbacks in the probe's live report
- where: packages/react/src/testing/leakProbe.ts:268 (watchTimer, watchFrames)
- scenario: Watch a same-origin iframe, schedule a timeout and animation frame inside it, then remove the iframe before either callback fires. A browser discards those requests with the browsing context. The records' held functions always return true and flush can still invoke the captured callbacks, so teardown reports or runs work from a discarded frame.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: clock registrations ignore their owning window's lifetime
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

<!-- done: 21 findings, files read: 26 -->
