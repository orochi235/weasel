## HTML attribute claims split across case variants
- where: packages/react/src/claimAttribute.ts:31 (claimAttribute)
- scenario: Claim `aria-hidden` as `true` on an HTML div, then claim `ARIA-HIDDEN` as `false`. Releasing the older claim and then the newer leaves `true` on the div. HTML resolves both names to the same attribute, so the last release should restore its original absence.
- evidence: read
- severity: medium
- fix: packages/react/src/claimAttribute.ts
- size: function
- cause: case-sensitive ownership key for a case-insensitive attribute
- confidence: sure

## A paint callback can erase a replacement frame requested by an update
- where: packages/react/src/scheduledFrame.ts:142 (useScheduledFrame)
- scenario: Queue paint P before update U on one clock. While P runs U ahead of itself, U calls P.cancel() and P.request(). P's old callback resumes, clears the replacement handle and consumes its request in the current frame. The canceled callback should leave the newly scheduled request for its own frame.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts
- size: function
- cause: schedule identity checked before reentrant updates only
- confidence: sure

## An update that throws defers the paint it already requested
- where: packages/react/src/scheduledFrame.ts:65 (runUpdate)
- scenario: An update changes a pose, requests paint on the same clock, then throws. Its finally restores the clock, but the same-frame drain is skipped and the paint waits for the next animation frame. The queued paint should still run in the current frame while the error is reported.
- evidence: read
- severity: low
- fix: packages/react/src/scheduledFrame.ts
- size: line
- cause: paint drain outside finally
- confidence: sure

## A staged settings change that is reverted still notifies
- where: packages/react/src/kitSettings.ts:105 (createStagedKitSettingsStore)
- scenario: Starting with a leaf at 100, stage 200, stage 100, then flush. Listeners are notified even though the store is back at the last published value and flush promises to notify only for a change since the last notice.
- evidence: read
- severity: low
- fix: packages/react/src/kitSettings.ts
- size: function
- cause: sticky dirty flag compares consecutive stages
- confidence: sure

## Mutating settings overrides changes live reads without publishing
- where: packages/react/src/kitSettings.ts:93 (createStagedKitSettingsStore)
- scenario: Create a writable store from a mutable overrides object with a 100 ms setting and subscribe. Edit the same object's leaf to 200 while preparing the next set call. get already returns 200 before set and subscribers still see the old snapshot. Reads should reflect the last installed values until a store operation publishes the new ones.
- evidence: read
- severity: medium
- fix: packages/react/src/kitSettings.ts
- size: function
- cause: live reads alias caller data while change detection snapshots it
- confidence: sure

## Abandoned-render helper can suspend its initial render
- where: packages/react/src/testing/abandonRender.tsx:36 (renderThenAbandon)
- scenario: A test passes the same props object for both renders to check abandoned render side effects independent of prop changes. The initial render also sets hang and commits only the fallback. The helper should distinguish the two render attempts by transition state.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/abandonRender.tsx
- size: function
- cause: props equality doubles as the transition marker
- confidence: sure

## Rendering a component without a canvas presses a different canvas
- where: packages/react/src/testing/giveKeys.ts:30 (renderWithKeys)
- scenario: Render a toolbar using renderWithKeys while an existing canvas is in the document. The helper synthesizes a press on that canvas and changes the active input scope even though the render mounted no canvas. The helper promises to press only when the render mounted one.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/giveKeys.ts
- size: function
- cause: document-wide fallback ignores ownership
- confidence: sure

## Baseline measurement can move its own marker to the next line
- where: packages/react/src/testing/baselineOf.ts:16 (baselineOf)
- scenario: Measure a label such as “Fill color opacity” in a narrow property column that wraps it onto two lines. The marker is appended after the entire text node, so it reports the last line's baseline rather than the first and can falsely fail a row alignment check.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/baselineOf.ts
- size: function
- cause: first text node treated as a single line
- confidence: sure

## DOM residue misses leaked top-level text
- where: packages/react/src/testing/domResidue.ts:10 (domResidue)
- scenario: An imperative portal appends a text node directly to body and leaves it after teardown. Before and after snapshots compare equal even though the document retains visible text.
- evidence: read
- severity: low
- fix: packages/react/src/testing/domResidue.ts
- size: function
- cause: element-only child enumeration
- confidence: sure

## Flush invokes callbacks canceled earlier in the same round
- where: packages/react/src/testing/leakProbe.ts:321 (runAll)
- scenario: Timeout A clears timeout B, both pending when flush starts. A removes B from the live map, but flush still runs B from its snapshot. The same applies to one frame callback canceling a later callback. A canceled callback should produce no effects.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: captured callbacks run without rechecking registration
- confidence: sure

## Removing a signal-bound listener leaves a closure on the signal
- where: packages/react/src/testing/leakProbe.ts:144 (watchListeners)
- scenario: Repeatedly mount and unmount nodes that add listeners with one shared controller's signal and explicitly remove the listeners during teardown. The probe leaves one abort handler per registration on the still-live signal, and each closure keeps its removed target and callback alive until abort.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: explicit listener removal never unhooks the probe's abort handler
- confidence: sure

## Restoring a leak probe leaves canceled timers flushable
- where: packages/react/src/testing/leakProbe.ts:365 (installLeakProbe)
- scenario: Schedule a timeout, then restore the probe before it fires. Restore cancels the native timer but leaves the callback and its captured state in the probe. Holding the restored probe and calling live or flush reports or runs the canceled work.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: restore clears native handles without clearing tracking state
- confidence: sure

## Restoring the probe leaves its once helpers installed
- where: packages/react/src/testing/leakProbe.ts:365 (installLeakProbe)
- scenario: Install the inner probe as in leakProbe.test.tsx, register a once listener on document, then restore the inner probe before dispatching. Removing the caller's listener afterward goes through only the outer patch. The inner helper is still registered on document and can appear as a leak to the outer probe.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: design
- cause: restoring methods does not uninstall per-listener instrumentation
- confidence: sure

## The leak probe misses listeners on nodes from an iframe
- where: packages/react/src/testing/leakProbe.ts:153 (watchListeners)
- scenario: A component adds a listener to the body of a same-origin iframe and forgets to remove it while the iframe stays mounted. That target inherits its own realm's EventTarget methods, so registration bypasses the probe. The reachability test also rejects a foreign-realm node.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: design
- cause: instrumentation and reachability assume the installing realm
- confidence: sure

## Tracking cannot distinguish a detached shadow host from a connected one
- where: packages/react/src/elementRoots.ts:52 (trackElement)
- scenario: Track an element inside a connected shadow host, then remove the host while keeping the same element in the ref. The document observer wakes, but appending the owner document to the detached root chain makes it identical to the connected chain. A tracker consumer such as useElementTracking receives no root-change reconciliation for that detach or the inverse attachment.
- evidence: read
- severity: medium
- fix: packages/react/src/elementRoots.ts
- size: function
- cause: fallback observation roots are also used as the change identity
- confidence: sure

## An adopted shadow tree can receive styles in the wrong root
- where: packages/react/src/adoptCss.ts:7 (styleRootOf)
- scenario: Move a host with an existing shadow tree from a same-origin iframe to the main document using adoptNode or appendChild. The shadow root retains its original realm's prototype while ownerDocument changes. styleRootOf tests the new realm's constructor, returns the document, and adoptCssOnce installs rules outside the shadow tree.
- evidence: read
- severity: medium
- fix: packages/react/src/adoptCss.ts
- size: line
- cause: current owner document mistaken for the root object's realm
- confidence: sure

## A failed CSS installation suppresses later retries
- where: packages/react/src/adoptCss.ts:61 (adoptCssOnce)
- scenario: Install fixed rules in an HTML document with no head yet on the style-element path. Appending the style throws. After a head is inserted, a retry for the same rules returns without installing them, because the first attempt already recorded success.
- evidence: read
- severity: low
- fix: packages/react/src/adoptCss.ts
- size: line
- cause: deduplication entry written before installation succeeds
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

<!-- done: 17 findings, files read: 22 -->
