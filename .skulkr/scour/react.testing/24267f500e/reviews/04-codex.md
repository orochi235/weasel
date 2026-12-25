## React 18 ref detachment skips the component's release callback
- where: packages/react/src/assignRef.ts:36 (relayRef)
- scenario: A component returns relayRef(ref, node, release) from its ref callback and uses release to undo setup. On React 18, unmount calls the callback with null and ignores the cleanup returned at attach time. The null branch clears the forwarded ref and skips release, leaving the component's setup in place.
- evidence: read
- severity: medium
- size: design
- cause: component cleanup exists only in the returned callback
- confidence: sure

## HTML attribute claims split ownership by spelling
- where: packages/react/src/claimAttribute.ts:31 (claimAttribute)
- scenario: Claim DATA-STATE as "one" on an HTML div, then claim data-state as "two". Release the first and then the second. Both spellings address the same DOM attribute, but the second claim saves "one" as its baseline and restores it after both claims end.
- evidence: read
- severity: medium
- size: function
- cause: case-sensitive claim keys for case-insensitive HTML attributes
- confidence: sure

## A paint callback can consume a replacement frame installed during its update pass
- where: packages/react/src/scheduledFrame.ts:142 (useScheduledFrame)
- scenario: A paint frame pulls an update forward. That update cancels the paint loop's outstanding request and requests another frame, for example after switching the clock. When the old paint callback resumes, it clears the replacement handle and consumes the new pending request on the old clock. The replacement callback then sees a null handle and does nothing.
- evidence: read
- severity: medium
- size: function
- cause: schedule identity checked only before running update callbacks
- confidence: sure

## Paint requested by an update that throws misses the current frame
- where: packages/react/src/scheduledFrame.ts:65 (runUpdate)
- scenario: An update changes state, asks a paint loop to draw it, then throws. The finally restores the update clock, but the exception skips the same-frame paint drain, so the paint runs on its own later frame and the change misses the current paint.
- evidence: read
- severity: low
- size: line
- cause: paint drain lies outside the finally block
- confidence: sure

## Reverting staged settings before flush still emits a change
- where: packages/react/src/kitSettings.ts:101 (createStagedKitSettingsStore)
- scenario: Stage a typeahead delay of 400 over 500, stage 500 again, then flush. Subscribers are notified even though every leaf matches the last published values.
- evidence: read
- severity: low
- size: function
- cause: pending tracks any intermediate change
- confidence: sure

## The abandoned-render helper can suspend the initial render
- where: packages/react/src/testing/abandonRender.tsx:36 (renderThenAbandon)
- scenario: Pass the same props object for both renders to test abandoned work with unchanged props. The initial render suspends too, committing the fallback and leaving no mounted host state for the transition to exercise.
- evidence: read
- severity: medium
- size: function
- cause: suspension tied to props equality instead of the render phase
- confidence: sure

## A multiline baseline measurement returns the last line's baseline
- where: packages/react/src/testing/baselineOf.ts:16 (baselineOf)
- scenario: Measure a narrow paragraph with one text node wrapping across two lines. The inserted probe follows the complete text node and measures the last line or wraps to a further line. The helper promises the first text's baseline.
- evidence: read
- severity: low
- size: function
- cause: probe placed after the entire text node
- confidence: sure

## Rendering without a canvas can change another mount's keyboard scope
- where: packages/react/src/testing/giveKeys.ts:30 (renderWithKeys)
- scenario: Render a canvas, then use renderWithKeys on a controls-only tree. The fallback presses the existing canvas even though the controls mounted none, changing input scope as a side effect of rendering unrelated UI.
- evidence: read
- severity: medium
- size: function
- cause: document-wide search ignores ownership of the canvas
- confidence: sure

## Moving aria-hidden between equivalent siblings can pass residue comparison
- where: packages/react/src/testing/domResidue.ts:18 (domResidue)
- scenario: Two anonymous sibling sections have equal descendant counts. Before mount only the first section has aria-hidden="true". Teardown clears it from the first and leaves it on the second. The hidden entries and structural counts compare equal despite the wrong section remaining hidden.
- evidence: read
- severity: medium
- size: function
- cause: hidden entries omit the location of the element
- confidence: sure

## A flush runs callbacks canceled earlier in the same batch
- where: packages/react/src/testing/leakProbe.ts:320 (runAll)
- scenario: Queue two animation frames, with the first canceling the second through cancelAnimationFrame. flush snapshots both, then invokes the second from that snapshot even after the first removes it from the live map. The same occurs with clearTimeout.
- evidence: read
- severity: medium
- size: line
- cause: stale callback snapshot
- confidence: sure

## A leak probe retains abort handlers after their listeners are removed
- where: packages/react/src/testing/leakProbe.ts:144 (watchListeners)
- scenario: Mount and unmount repeatedly using the same long-lived signal, explicitly removing each event listener without aborting the signal. Each removal drops the probe record but leaves an abort closure on the signal that retains the target and callback until abort, including after probe restore.
- evidence: read
- severity: medium
- size: function
- cause: abort bookkeeping has no detach path
- confidence: sure

## The probe omits observer leaks on connected iframe elements
- where: packages/react/src/testing/leakProbe.ts:77 (reachable)
- scenario: Construct a tracked MutationObserver from the test's global and observe an element created by a same-origin iframe's document. Leave the observer active and the element connected after unmount. The element fails the outer realm's instanceof Node check, so the observation is absent from live().
- evidence: read
- severity: medium
- size: function
- cause: reachability depends on the outer realm's Node constructor
- confidence: sure

## A bound global event listener can be tracked against the wrong target
- where: packages/react/src/testing/leakProbe.ts:156 (watchListeners)
- scenario: In a test environment that copies bound window methods to a separate global object, use globalThis.addEventListener and leave the listener attached. The bound native method adds it to window, but the probe records globalThis as the target. Where globalThis and window differ, the reachability predicate rejects it.
- evidence: read
- severity: medium
- size: function
- cause: wrapper receiver differs from the bound registration target
- confidence: sure

## Tracking misses moves into an already attached, previously unknown shadow root
- where: packages/react/src/elementRoots.ts:57 (trackElement)
- scenario: Track an element in a detached subtree, then insert that subtree directly into an existing shadow root without an owner commit. The tracker watches the document only. The insertion is inside a shadow tree, so no watched mutation fires and the new style or observation root goes undiscovered.
- evidence: read
- severity: medium
- size: design
- cause: only known roots can trigger root rediscovery
- confidence: sure

## Restoring the leak probe leaves its once-listener helpers installed
- where: packages/react/src/testing/leakProbe.ts:365 (installLeakProbe)
- scenario: Install the probe, register a once listener on document, restore the probe, then remove the original listener by callback before the event fires. The restored native remove only removes the original callback. The probe's separate helper remains on document, retaining the callback until that event occurs.
- evidence: read
- severity: medium
- size: function
- cause: restoration undoes method patches without removing helper listeners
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
