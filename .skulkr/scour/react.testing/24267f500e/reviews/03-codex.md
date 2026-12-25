## Canceling and requesting paint during an update loses the replacement frame
- where: packages/react/src/scheduledFrame.ts:143 (useScheduledFrame)
- scenario: Paint's browser callback runs an update early. That update calls the paint handle's cancel() and then request() to replace the outstanding work. The old paint callback resumes, clears the replacement's handle, and consumes its request at the old timestamp. The replacement should remain scheduled for the next frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: schedule identity is checked before calling updates but never after
- confidence: sure

## An update can make paint run after its visibility gate has closed
- where: packages/react/src/scheduledFrame.ts:143 (useScheduledFrame)
- scenario: A paint loop and update loop share a clock. The paint callback pulls the update forward, and the update synchronously commits a render that removes the paint loop's hidden-running escape hatch while the document is hidden. Suspension cancels the schedule but keeps its request pending. Paint resumes and consumes the held request while hidden, leaving nothing to re-arm on resume.
- evidence: read
- severity: medium
- fix: packages/react/src/useVisibleRaf.ts
- size: function
- cause: schedule and visibility are not revalidated after running updates
- confidence: sure

## Mixed-case HTML attribute names create independent claim stacks
- where: packages/react/src/claimAttribute.ts:31 (claimAttribute)
- scenario: Two owners claim "INERT" and "inert" on the same HTML element, then release the older claim first. With empty-string claims the older release removes the attribute while the newer owner still holds it. Both spellings should participate in the same stack because HTML attribute access folds ASCII case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: claim map keys are case-sensitive even for HTML attribute lookup
- confidence: sure

## A multiline label is measured at its last line's baseline
- where: packages/react/src/testing/baselineOf.ts:16 (baselineOf)
- scenario: A browser test measures a label whose first text node wraps onto two lines. The inline probe is appended after the entire text node, so the test compares the last line's baseline instead of the first line's baseline, and the probe can itself wrap to a new line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: probe follows the full text node
- confidence: sure

## Rendering a canvas-free view can activate an unrelated canvas
- where: packages/react/src/testing/giveKeys.ts:30 (renderWithKeys)
- scenario: Render canvas A, then use renderWithKeys to mount a toolbar with no canvas. The helper sends a middle press to A, changing the keyboard scope despite the second render having mounted no canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unscoped document fallback
- confidence: sure

## The initial render can suspend when the two fixture values are equal
- where: packages/react/src/testing/abandonRender.tsx:36 (renderThenAbandon)
- scenario: A test passes the same props object for both renders to exercise a repeated render. The initial mount renders only the Suspense fallback, so the test has no committed subject to compare with the abandoned transition.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixture value identity substitutes for render phase
- confidence: sure

## Flushing runs callbacks canceled by another callback in the same batch
- where: packages/react/src/testing/leakProbe.ts:319 (runAll)
- scenario: Queue frames A and B, with A canceling B when it runs. flush() snapshots both pending entries, and runs B from that snapshot after A removes it. The browser would skip B. The same problem affects timeouts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending membership is not rechecked before invoking a callback
- confidence: sure

## Listener tracking leaves abort handlers behind after ordinary removal
- where: packages/react/src/testing/leakProbe.ts:144 (watchListeners)
- scenario: Attach a listener to an element using a long-lived AbortController, then explicitly remove the listener and unmount the element. The probe's own abort callback remains registered and retains the detached element and listener until that controller aborts. In the same realm the probe may also report its own retained abort listeners as records on the signal, although reachable() filters signals out of live().
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop removes only the once helper and never unregisters the abort watcher
- confidence: sure

## Restoring the probe leaves its once and abort instrumentation installed
- where: packages/react/src/testing/leakProbe.ts:365 (installLeakProbe)
- scenario: Register a once listener on window while the probe is installed, restore, and then remove the application listener normally. The restored removeEventListener cannot remove the probe's helper, which stays on window until a matching event fires. Signal helpers likewise survive restore.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: restore only clears timers and replaces patched methods
- confidence: sure

## The probe misses registrations made on iframe windows and their nodes
- where: packages/react/src/testing/leakProbe.ts:77 (reachable)
- scenario: Mount a component into a same-origin iframe and let it leak a resize listener on that iframe's window. The listener is on a different realm's EventTarget prototype, so the probe never records it. Even a recorded foreign target fails the ambient window and Node checks.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: instrumentation and reachability use the ambient realm only
- confidence: sure

## String-valued browser timers are silently suppressed under the probe
- where: packages/react/src/testing/leakProbe.ts:182 (watchTimer)
- scenario: A browser test installs the probe and code schedules a DOM setTimeout with a string handler, such as a legacy integration's "window.refresh()". The probe schedules its wrapper and drops the body even on a real timer tick, changing the behavior under test.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the wrapper executes function handlers only
- confidence: sure

## Dotted setting names read differently through the snapshot and the store
- where: packages/react/src/kitSettings.ts:40 (leafAt)
- scenario: A consumer augments KitSettings with an area named "editor.tools" containing a numeric size. Both the override object and the path "editor.tools.size" typecheck. The provider snapshot flattens to that path and useKitSetting reads the number, while useKitSettings().get splits the path and returns undefined. If both the dotted and nested forms exist, the snapshot also conflates them.
- evidence: read
- severity: low
- fix:
- size: design
- cause: path generation accepts separator characters in keys without escaping
- confidence: sure

## A detached shadow tree can be missed when attached to a different document
- where: packages/react/src/elementRoots.ts:49 (trackElement)
- scenario: Track a node in a detached shadow host created in the main document, then append the host directly into an iframe document. The old document has no removal mutation, the shadow root has no child mutation, and the new document is unwatched. The tracker never reports the new document or root chain until an unrelated sync, leaving document-bound subscriptions stale.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutation subscriptions cover only roots known before cross-document insertion
- confidence: sure

## A throwing update delays paint that it already requested
- where: packages/react/src/scheduledFrame.ts:65 (runUpdate)
- scenario: An update writes state, requests a paint on the same clock, and then throws while calling another application callback. The update restores the phase marker, but skips draining the paint it queued. The paint waits a browser frame despite the same-frame guarantee, even when another loop catches and reports the update's exception through runDue.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the paint drain is after the finally block
- confidence: sure

## An omitted jsdom position is treated as an absolute containing block
- where: packages/react/src/containingBlock.ts:36 (isContainingBlock)
- scenario: A jsdom caller checks a plain unstyled div as a candidate containing block for an absolute child. jsdom reports an empty computed position where the initial value is static, and the div is classified as positioned. The same div with explicit position: static returns false.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty computed position is not normalized to its initial value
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
