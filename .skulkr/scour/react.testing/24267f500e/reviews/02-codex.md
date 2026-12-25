## Claims for differently capitalized HTML attribute names compete without sharing ownership
- where: packages/react/src/claimAttribute.ts:31 (claimAttribute)
- scenario: Claim `INERT` on an HTML element, then claim `inert` with the same empty value. Releasing the first claim removes the attribute while the second claim remains live. Both names address the same HTML attribute and should share a claim stack.
- evidence: read
- severity: low
- fix: packages/react/src/claimAttribute.ts
- size: function
- cause: claim keys preserve spelling while HTML folds case
- confidence: sure

## Stylesheet fallback throws for documents with no head
- where: packages/react/src/adoptCss.ts:41 (adoptCss)
- scenario: Pass an SVG document from DOMParser to adoptCss. It has no defaultView and no head, so the fallback throws instead of installing the stylesheet in the document. adoptCssOnce also records the rules before that throw and skips a subsequent attempt.
- evidence: read
- severity: low
- fix: packages/react/src/adoptCss.ts
- size: function
- cause: fallback assumes an HTML head and caches before installation
- confidence: sure

## Settings paths with dots in a declared key are advertised but unreadable
- where: packages/react/src/kitSettings.ts:35 (leafAt)
- scenario: Create a typed store with a literal key `"editor.snap"` set to true. The types accept get("editor.snap") and flatten records it as changed, but get splits the key and returns undefined.
- evidence: read
- severity: low
- fix: packages/react/src/kitSettings.ts
- size: design
- cause: path types admit the separator in keys
- confidence: sure

## A paint consumes a replacement request after an update cancels its current frame
- where: packages/react/src/scheduledFrame.ts:145 (useScheduledFrame)
- scenario: Queue a paint and an update on one clock. The paint callback starts first and runs the update early. The update cancels and re-requests the paint, for example to defer drawing to the next frame. The original callback clears the replacement handle and consumes its pending flag, drawing immediately and leaving the new callback with nothing to do.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts
- size: function
- cause: paint continues with stale schedule ownership after invoking updates
- confidence: sure

## Early paint can promote an update registered for the next frame
- where: packages/react/src/scheduledFrame.ts:142 (useScheduledFrame)
- scenario: Update A requests previously idle update B and a paint while its native frame is running. The early paint drains dueUpdates, which already includes B. B runs at A's timestamp even though its request was made during the frame and the clock scheduled it for the next one. The same B request waits a frame when A does not request paint.
- evidence: read
- severity: medium
- fix: packages/react/src/scheduledFrame.ts
- size: design
- cause: due updates are grouped by clock without a frame boundary
- confidence: sure

## Rendering equal values suspends the initial mount in the abandon helper
- where: packages/react/src/testing/abandonRender.tsx:36 (renderThenAbandon)
- scenario: Call renderThenAbandon(false, false, view) to test an abandoned rerender with identical props. Hang suspends the first render, so view(false) never commits. Suspension should depend on which render was requested. With NaN the same comparison misses the second suspension entirely.
- evidence: read
- severity: low
- fix: packages/react/src/testing/abandonRender.tsx
- size: function
- cause: suspension is keyed to props equality
- confidence: sure

## Rendering a view without a canvas can activate another view's canvas
- where: packages/react/src/testing/giveKeys.ts:30 (renderWithKeys)
- scenario: Mount a canvas, then call renderWithKeys on a separate toolbar mounted alongside it. The toolbar has no canvas and the helper presses the previously mounted canvas. It promises to press only a canvas from the render it just performed.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/giveKeys.ts
- size: function
- cause: document-wide fallback has no mount ownership check
- confidence: sure

## The baseline probe can wrap onto a second line
- where: packages/react/src/testing/baselineOf.ts:16 (baselineOf)
- scenario: Measure a narrow paragraph whose first text node wraps onto several lines or ends with a line break under pre-wrap. The appended inline box follows the end of the text and measures a later baseline instead of the first text's baseline.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/baselineOf.ts
- size: function
- cause: probe is inserted after the entire text node
- confidence: sure

## Residue snapshots miss text overlays left directly in a portal host
- where: packages/react/src/testing/domResidue.ts:10 (domResidue)
- scenario: A preexisting live-region portal host gains a text node that remains after unmount, or a tree leaves a text node directly under body. The before and after snapshots match because children and getElementsByTagName count only elements.
- evidence: read
- severity: low
- fix: packages/react/src/testing/domResidue.ts
- size: function
- cause: residue counts omit text nodes
- confidence: sure

## Store reads and notifications disagree for class-based settings
- where: packages/react/src/kitSettings.ts:44 (flatten)
- scenario: Use a settings class with a readonly own field defined by a non-enumerable property descriptor. get reads that own field, but replacing the settings with another instance that has a different field value changes get without notifying any subscriber. This also makes the provider snapshot omit the field.
- evidence: read
- severity: low
- fix: packages/react/src/kitSettings.ts
- size: function
- cause: lookup accepts own properties that enumeration skips
- confidence: sure

## An abortable listener retains its target after manual removal
- where: packages/react/src/testing/leakProbe.ts:144 (watchListeners)
- scenario: Register a listener on a mounted node using a long-lived signal and remove the listener during teardown. The probe's abort handler remains attached to the signal, retaining the target and callback after the node is detached. Repeated mounts accumulate these handlers until abort.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: abort bookkeeping has no unsubscribe on drop
- confidence: sure

## Duplicate registration of a preexisting once listener reports a new leak
- where: packages/react/src/testing/leakProbe.ts:133 (watchListeners)
- scenario: Add a once listener to document before installing the probe, then register the same callback during measurement. The extra helper is installed even though the browser deduplicates the existing listener, so the probe reports a new live registration before dispatch.
- evidence: read
- severity: low
- fix: packages/react/src/testing/leakProbe.ts
- size: design
- cause: bookkeeping cannot identify registrations made outside its wrappers
- confidence: sure

## Restoring the probe leaves its once helpers registered
- where: packages/react/src/testing/leakProbe.ts:365 (installLeakProbe.restore)
- scenario: Register a once listener on document and restore the probe before its event fires. Remove the original listener using the restored API. The probe's extra listener still remains until the event and retains the original callback through the entry. Restore should remove its own registrations.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: restore undoes method patches without removing listener instrumentation
- confidence: sure

## Flush invokes callbacks canceled earlier in the same batch
- where: packages/react/src/testing/leakProbe.ts:319 (runAll)
- scenario: Queue two animation frames where the first cancels the second. flush snapshots both, then runs the second even after cancelAnimationFrame removed it from the pending map. The same applies to one timeout clearing another. Teardown tests can therefore execute or count work that was canceled.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: the flush snapshot is executed without checking registration identity
- confidence: sure

## The probe misses connected targets and browser APIs in popouts
- where: packages/react/src/testing/leakProbe.ts:77 (reachable)
- scenario: Mount a component into an iframe document and leave behind a listener on its window or on one of its still-connected elements. The probe patches the current realm and only recognizes its own window, document and Node instances. Popout clocks and observer constructors also bypass the current-scope wrappers.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: design
- cause: instrumentation and reachability are limited to one realm
- confidence: sure

## String timer handlers stop executing while the probe is installed
- where: packages/react/src/testing/leakProbe.ts:182 (watchTimer)
- scenario: In a browser, schedule a documented HTML string timer such as setTimeout("window.dispatchEvent(new Event('ready'))", 0). The probe replaces the script with a closure that discards it, so the event never fires.
- evidence: read
- severity: low
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: timer wrapper only executes function handlers
- confidence: sure

## The media mock misses onchange and accepts listeners the browser keeps distinct
- where: packages/react/src/testing/leakProbe.ts:290 (watchMedia)
- scenario: Assign a callback to matchMedia("(min-width: 1px)").onchange and forget to clear it. No media registration is recorded. Also, adding the same callback with capture true and false and removing only one registration clears the mock's sole entry.
- evidence: read
- severity: medium
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: mock models only one registration per callback and treats onchange as plain data
- confidence: sure

## Restoring the probe retains canceled timer callbacks and lets a later flush run them
- where: packages/react/src/testing/leakProbe.ts:365 (installLeakProbe.restore)
- scenario: Keep a probe handle after restoring it with a pending timeout. Restore cancels the underlying timer but keeps its closure and record in the map. live still reports the timeout and flush subsequently runs it.
- evidence: read
- severity: low
- fix: packages/react/src/testing/leakProbe.ts
- size: function
- cause: restore cancels handles without clearing the probe's bookkeeping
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

<!-- done: 18 findings, files read: 22 -->
