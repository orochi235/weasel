## Moving a kept element to a new branch leaves its new location inert
- where: packages/react/src/inertOutside.ts:38 (inertOutside)
- scenario: Keep a dialog inside one body child, then move it into another existing body child while the modal remains open. The old parent is observed, but moving the dialog did not change the body's child list. The new branch retains its inert claim and the dialog becomes unusable. The ancestry and claims should follow the kept element.
- evidence: read
- severity: medium
- size: function
- cause: fixed set of observed ancestors
- confidence: sure

## Layout ancestry skips slots in closed shadow roots
- where: packages/react/src/elementRoots.ts:17 (laidOutIn)
- scenario: A custom element with a closed shadow root puts its slot inside an overflow scroller. A light-DOM child projected into that slot has a null public assignedSlot, so layout traversal jumps to its light-DOM parent. layoutRootsOf omits the shadow scroller's root and scroll-driven position tracking misses its scrolls.
- evidence: read
- severity: low
- size: design
- cause: closed-root slot assignments are hidden from assignedSlot
- confidence: sure

## A dotted settings key can override the nested setting with the same path
- where: packages/react/src/kitSettings.ts:44 (flatten)
- scenario: Define a store schema with 'tree.typeaheadMs' and tree.typeaheadMs, as anticipated by KitSettingPath's documentation. Pass both keys with different values and put the literal dotted key last. The advertised getter for the nested setting returns the literal key's value, even though the type excludes that key from the path space.
- evidence: read
- severity: low
- size: line
- cause: flattening accepts dotted keys that the path type excludes
- confidence: sure

## Rendering into a reused container can give keys to an existing canvas
- where: packages/react/src/testing/giveKeys.ts:32 (renderWithKeys)
- scenario: Render a canvas, then call renderWithKeys with that result's container and a view that preserves the first canvas and adds a second. The container query picks the preexisting first canvas and activates its scope despite the helper's promise to activate only a canvas this render mounted.
- evidence: read
- severity: medium
- size: line
- cause: the container search skips the pre-render identity filter
- confidence: sure

## A previous frame settle can release a later settle's frames
- where: packages/react/src/testing/frameClock.ts:109 (settleFrames)
- scenario: Release a settle, begin another and hold its frames, then call the first release again from a test's cleanup. The old release clears the second settle's global state and runs the second settle's callbacks early. Each handle should control only its own settle.
- evidence: read
- severity: low
- size: function
- cause: settle handles do not check ownership
- confidence: sure

## A paint requested by a drained update can run before the remaining updates
- where: packages/react/src/scheduledFrame.ts:75 (runUpdate)
- scenario: On one clock, an update runs first and requests a paint while two other updates are queued. That paint starts draining the queued updates. The first drained update requests another paint, which runs as soon as that update returns. The clock has already marked the drain as complete for this timestamp, so the second paint sees state before the last queued update has run.
- evidence: read
- severity: medium
- size: design
- cause: paint draining can reenter an unfinished update drain
- confidence: sure

## Constructed sheets silently drop CSS imports
- where: packages/react/src/adoptCss.ts:35 (placeCss)
- scenario: Pass CSS beginning with an @import for a local stylesheet, or add the import with the returned write method. Browsers with constructable stylesheets discard the import through replaceSync while the style-element fallback loads it. The same CSS should apply in both paths.
- evidence: read
- severity: medium
- size: function
- cause: constructed stylesheets cannot retain import rules
- confidence: sure

## Size query containers are incorrectly treated as fixed containing blocks
- where: packages/react/src/containingBlock.ts:19 (holdsFixed)
- scenario: Put a viewport-fixed overlay inside a plain container-type: inline-size wrapper in current Chromium. Size query containers no longer implicitly apply layout containment, so the viewport anchors the overlay. The helper returns true for the wrapper and overlayFrame can use the wrapper's coordinates.
- evidence: read
- severity: medium
- fix: packages/react/src/containingBlock.test.ts
- size: line
- cause: obsolete implicit layout-containment rule
- confidence: likely

## Baseline measurement selects hidden text before visible text
- where: packages/react/src/testing/baselineOf.ts:8 (baselineOf)
- scenario: Measure an element containing a display:none label followed by visible text. The walker selects the hidden label and inserts its probe there. The resulting zero rect reports a baseline at viewport y=0 even though the first drawn text has a baseline where the visible text sits.
- evidence: read
- severity: medium
- size: function
- cause: text selection checks content without checking layout
- confidence: sure

## Native resize and intersection callbacks stop while the leak probe is installed
- where: packages/react/src/testing/leakProbe.ts:377 (watchObservers)
- scenario: Install the probe in a browser or watch a same-origin browser frame, then mount a component that depends on a resize or intersection observer's initial notification. Both constructors are replaced with inert stand-ins even though the browser provides them. The mount never sees the observation, so the test exercises a different lifecycle and can miss registrations made by the callback.
- evidence: read
- severity: medium
- size: line
- cause: unconditional replacement with jsdom observer stand-ins
- confidence: sure

## The probe keeps counting listeners removed by abort when abort propagation is stopped
- where: packages/react/src/testing/leakProbe.ts:222 (watchListeners)
- scenario: An AbortController's signal already has an abort listener that stops immediate propagation. Add a document listener with that signal under the probe and abort it. The platform removes the document listener through its abort steps, but the probe's later abort event listener never runs and live() reports a leak on the document.
- evidence: read
- severity: low
- size: function
- cause: native abort cleanup is inferred from a stoppable event
- confidence: sure

## Media subscription tracking can retain an aborted listener
- where: packages/react/src/testing/mediaList.ts:49 (mediaList)
- scenario: Register an abort listener that stops immediate propagation on a controller before passing its signal to a change listener. Aborting removes the wrapped native listener, but the stub's cleanup event listener is skipped. Its subscription count stays elevated and adding the same callback again without a signal is ignored.
- evidence: read
- severity: low
- size: function
- cause: native abort cleanup and the stub registry can diverge
- confidence: sure

## Removing a watched iframe leaves its canceled work in the probe
- where: packages/react/src/testing/leakProbe.ts:299 (watchFrames)
- scenario: Watch a same-origin iframe, request an animation frame or a long timer in it, and remove the iframe before it fires. The browser discards the window's work, but the records unconditionally report themselves held and flush can invoke the discarded callbacks after the frame is gone.
- evidence: read
- severity: medium
- size: function
- cause: timer and frame records have no window lifetime check
- confidence: sure

## The no-preference color scheme resolves to light in browsers
- where: packages/react/src/colorScheme.ts:12 (systemColorScheme)
- scenario: Use a browser with no expressed operating-system color scheme preference. Its light query matches because light includes the no-active-preference case. Both readers return light while the documented default, the server snapshot and the no-matchMedia path return dark.
- evidence: read
- severity: low
- size: design
- cause: a light match cannot distinguish explicit light from no preference
- confidence: sure

## DOM residue omits everything inside an existing shadow host
- where: packages/react/src/testing/domResidue.ts:25 (walk)
- scenario: Snapshot the document before and after mounting a component that leaves a portal node or style element in an existing open shadow root. The host's attributes and light DOM are unchanged, so the two snapshots compare equal despite the retained DOM.
- evidence: read
- severity: medium
- size: function
- cause: traversal only walks light DOM children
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

<!-- done: 15 findings, files read: 26 -->
