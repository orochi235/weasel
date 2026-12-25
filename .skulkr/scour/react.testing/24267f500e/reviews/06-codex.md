## A paint callback can discard its replacement after an update cancels and re-requests it
- where: packages/react/src/scheduledFrame.ts:142 (useScheduledFrame)
- scenario: A paint callback pulls in an outstanding update on the same clock. The update calls the paint handle's cancel and request, which installs a replacement frame. The old callback clears the replacement's handle and consumes its pending flag, painting immediately despite the cancel. The replacement should own the request.
- evidence: read
- severity: medium
- size: function
- cause: schedule ownership checked only before invoking other loops
- confidence: sure

## A throwing update delays the paint it requested
- where: packages/react/src/scheduledFrame.ts:65 (runUpdate)
- scenario: An update publishes a change, requests a paint, then throws. The paint was queued for the end of the update, but the throw skips the drain, leaving it to its next native frame. The requested paint should still run in the update's frame.
- evidence: read
- severity: low
- size: function
- cause: paint drain outside exception-safe cleanup
- confidence: sure

## Moving a tracked node between a detached subtree and its document suppresses the change callback
- where: packages/react/src/elementRoots.ts:53 (trackElement)
- scenario: A stable ref still points to an element when its parent is removed from the document and later reinserted. The document observer calls sync on each move, but the fallback owner document makes the detached root list identical to the connected one. Consumers receive no callback to re-read the element's changed placement.
- evidence: read
- severity: medium
- size: function
- cause: observation fallback conflated with actual root membership
- confidence: sure

## Settings paths with literal dots bypass store reads and can suppress notifications
- where: packages/react/src/kitSettings.ts:35 (leafAt, flatten)
- scenario: A typed store with a numeric key named 'camera.speed' accepts get('camera.speed'), yet get walks two separate keys and returns undefined. A generic schema with both that literal key and a nested camera.speed also lets the two leaves overwrite each other in the comparison map, so a changed nested value can go unannounced. The type, lookup and comparison need the same path grammar.
- evidence: read
- severity: low
- size: design
- cause: unescaped path separator
- confidence: sure

## An override mutated before set changes the store without a notification
- where: packages/react/src/kitSettings.ts:111 (createStagedKitSettingsStore)
- scenario: A caller constructs a store with a mutable settings object, subscribes, and edits its numeric leaf while preparing its next set. The store's get already returns the new value while subscribers still have the old one. The copied leaves used for comparison still hold the old value, so the later set notifies only after this inconsistency. Reads should use the published snapshot.
- evidence: read
- severity: low
- size: function
- cause: reads alias the caller's object
- confidence: sure

## Differently cased claims on one HTML attribute lose the older claim
- where: packages/react/src/claimAttribute.ts:31 (claimAttribute)
- scenario: Claim inert with value A, then INERT with value B on the same HTML element. Release the first and then the second. The browser treats both names as one, but the separate stacks restore A even though both claims ended. The original unclaimed state should return.
- evidence: read
- severity: low
- size: function
- cause: claim key ignores HTML attribute name normalization
- confidence: sure

## Detached documents require a global ShadowRoot even when the root is an ordinary document
- where: packages/react/src/adoptCss.ts:7 (styleRootOf)
- scenario: A Node DOM consumer passes an element from a parsed HTML document with no defaultView and no globally installed ShadowRoot. styleRootOf evaluates the unbound identifier and throws before returning the owner document.
- evidence: read
- severity: low
- size: line
- cause: unguarded fallback to an ambient DOM constructor
- confidence: sure

## Passing the same props object twice prevents the initial render from committing
- where: packages/react/src/testing/abandonRender.tsx:36 (renderThenAbandon)
- scenario: A test passes the same props object for both attempts to exercise an impure render with unchanged input. The initial attempt also satisfies props.p === b, so only the fallback commits. The first attempt should commit and only the transition attempt should suspend.
- evidence: read
- severity: low
- size: function
- cause: transition identity inferred from props equality
- confidence: sure

## The baseline probe measures the last line of wrapped text
- where: packages/react/src/testing/baselineOf.ts:16 (baselineOf)
- scenario: A narrow property label wraps one text node onto two lines. The probe is appended after the whole node and measures the second line, making an alignment assertion fail against an adjacent control aligned with the first line.
- evidence: read
- severity: medium
- size: function
- cause: probe inserted after the entire text node
- confidence: sure

## Rendering a view without a canvas activates a canvas from another view
- where: packages/react/src/testing/giveKeys.ts:30 (renderWithKeys)
- scenario: A test renders a canvas in one container and then uses renderWithKeys to mount a toolbar in another. The toolbar has no canvas, so the helper presses the existing canvas, changing keyboard routing despite the helper's documented condition that the render mounted a canvas.
- evidence: read
- severity: medium
- size: function
- cause: unscoped document fallback
- confidence: sure

## DOM residue misses leaked attributes on persistent overlay hosts
- where: packages/react/src/testing/domResidue.ts:9 (domResidue)
- scenario: An overlay leaves a scroll lock style or class on a persistent application wrapper under body. The before and after snapshots compare equal when its ID and descendant count stay the same and the wrapper has none of the queried accessibility attributes.
- evidence: read
- severity: low
- size: function
- cause: persistent descendants represented only by tag, ID and count
- confidence: sure

## Flushing invokes callbacks that an earlier callback canceled
- where: packages/react/src/testing/leakProbe.ts:319 (runAll)
- scenario: The first queued timeout clears a second queued timeout, or the first frame cancels a second frame in the same batch. The probe snapshots pending entries before either callback runs and still calls the canceled one, potentially causing side effects or registering apparent leaks after cleanup.
- evidence: read
- severity: medium
- size: function
- cause: no pending membership check before dispatch
- confidence: sure

## Tracking signal-bound listeners retains removed elements until the signal aborts
- where: packages/react/src/testing/leakProbe.ts:144 (watchListeners)
- scenario: A test adds a listener with a shared AbortController to each mounted element and explicitly removes the listener during cleanup. The probe adds an abort callback capturing the element and original listener on every mount. Removal deletes the record but leaves that callback attached, keeping old elements alive until the shared controller aborts.
- evidence: read
- severity: medium
- size: function
- cause: abort bookkeeping has no unsubscribe on listener removal
- confidence: sure

## Restoring the probe leaves its own once helper attached
- where: packages/react/src/testing/leakProbe.ts:365 (installLeakProbe.restore)
- scenario: Install a probe, register a once listener on document, and restore before the event fires. Restore reinstates the original removal method. Removing the application listener now cannot remove the probe's private helper, which stays registered until the event fires and keeps probe state reachable.
- evidence: read
- severity: medium
- size: function
- cause: restore undoes method patches without releasing instrumentation listeners
- confidence: sure

## The media stand-in keeps removed-by-signal listeners in the leak count
- where: packages/react/src/testing/leakProbe.ts:309 (watchMedia)
- scenario: A test mounts code that attaches a MediaQueryList change listener with an AbortController and aborts during teardown. Native registration would be cleaned up. The fake ignores the options and still counts the listener, failing a teardown test for correct application code.
- evidence: read
- severity: low
- size: function
- cause: event listener options dropped by the stand-in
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
packages/react/src/testing/giveKeys.ts
packages/react/src/testing/leakProbe.ts

<!-- done: 15 findings, files read: 22 -->
