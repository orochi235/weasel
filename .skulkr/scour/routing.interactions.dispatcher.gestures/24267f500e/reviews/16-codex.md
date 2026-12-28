## A drag watch can redirect a move or release into a replacement gesture
- where: packages/routing/src/interactions/dispatcher/handOff.ts:25 (pumpDrag)
- scenario: A drag watch's sampled callback cancels its drag and dispatches a new press for the same pointer. The outer move pumps the new handle without sampling that move onto its trail, or the outer release commits the new handle. The input should stop once its original record leaves the slot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: slot identity unchecked after watch callback
- confidence: sure

## End-context mapping can cause a release to take a replacement handle
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:70 (endGesture)
- scenario: A host's client-to-local mapper publishes a change that synchronously cancels the dispatcher while it is mapping a release. endGesture then calls take on an empty slot and logs an error from trying to end undefined. If the change also opens a new drag for that pointer, the old release removes and ends the new handle using the old drag's context.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot identity unchecked after mapping callback
- confidence: sure

## A deferred drag can start on the location of an unseen release
- where: packages/routing/src/interactions/dispatcher/handOff.ts:32 (pumpDrag)
- scenario: A mouse goes down on a thresholded drag target, releases off-page before crossing the threshold in any observed move, then returns with no buttons pressed. The pointer channel synthesizes an unseen release at the return point. A distant return point crosses the threshold and starts, moves and commits the drag even though it was never observed dragging that far. sampleRelease already excludes that point from the trail because it is not the release location.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: threshold check ignores unseen release flag
- confidence: likely

## Removing a view can leave its pointer drag in flight after release
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:280 (createDispatchCore.routeAt)
- scenario: Start a drag in a panel, close that panel while its pointer is held, and release over the canvas. The view resolver now falls back to the root, so the root receives pointerup while the panel's dispatcher still owns the handle. Tracking retains that dispatcher for eventual teardown, but does not end its gesture when the panel is removed. The held handle and its subscription can remain for the rest of the canvas's lifetime.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/dispatcher/trackDispatchers.ts
- size: design
- cause: pointer pin retains the resolver without retaining the gesture's dispatcher
- confidence: sure

## A saved root route survives replacement of its dispatcher
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:305 (createDispatchCore.restoreRoute)
- scenario: A touch press arms a long-press timer on the root, then the host replaces the hook's dispatcher prop before the timer fires. The saved route records the old dispatcher, but restoring a null id always succeeds. The old press's long-press binding runs on the new dispatcher even though the new dispatcher never saw the press. The equivalent replacement of a named view invalidates its saved route.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: saved dispatcher identity checked only for named views
- confidence: sure

## An explicit dispatch to an old view can report a different view's context
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:321 (createDispatchCore.dispatch)
- scenario: Start a held key in a panel, remove the panel, then release the key. The keyboard channel calls dispatch with the original dispatcher and view id. targetOf falls back to the root because that id is no longer live, so the panel action's onEnd receives viewId null. A replacement under the same id can likewise supply the replacement's mapping and dependencies. The release should describe the view that took the key down.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: design
- cause: explicit dispatcher and invocation context resolved independently
- confidence: sure

## Handoff traces report empty handles for actions that never ran
- where: packages/routing/src/interactions/dispatcher/handOff.ts:64 (handOff)
- scenario: Start a drag whose onMove returns pass, with tracing on, and inspect the handoff record. If the passing action still matches the press and its gate passes, the handoff callback returns empty-handle for it without invoking start. The trace claims start returned an empty handle, even though it returned the handle that just passed the drag. A reader needs a verdict identifying an action already excluded from this handoff.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatchRecord.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: previously passed actions encoded as runtime invocation failures
- confidence: sure

## Mode filtering can emit an enabled-gate refusal without calling enabled
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:71 (firstRefusal)
- scenario: Dispatch a non-repeat key bound to the built-in tool.offhand action with capability tags blocked by the active mode and no other matching action. walk labels the capability filter's rejection declined with reason mode before asking enabled. firstRefusal treats that step as an enabled refusal and calls the host's refused callback, whose contract requires an actual enabled refusal.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/walk.ts, packages/routing/src/interactions/dispatcher/dispatchRecord.ts
- size: design
- cause: mode filtering and enabled refusals share a walk verdict
- confidence: sure

## The hover channel switch is documented as independent but ignored with pointer enabled
- where: packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts:311 (UseGestureDispatcherOptions.channels)
- scenario: Mount a surface with channels.hover false to keep press and drag bindings while disabling hover bindings and cursor updates. The options contract says a false channel leaves its listeners unattached, but attachInput installs the full pointer and hover pump whenever pointer is true. Hover actions still run. The public options need to express that dependency or honor the independent switch.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: hover switch only gates the hover-only listener set
- confidence: sure

## A held-key repeat can be claimed inside a text field by a binding excluded there
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:120 (heldAgain)
- scenario: Open a held-key gesture with a Ctrl chord from the canvas on a binding without inFields. Move focus into a canvas text field while keeping the chord down, for example by clicking an input. A repeated keyHeld down with held true and field true is reported handled by the existing gesture, even though that same reach excludes the binding on a fresh press. This can suppress the field's default handling of the chord. The original keyup still needs to end the gesture.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/inFlightGestures.ts, packages/routing/src/interactions/dispatcher/startGesture.ts
- size: function
- cause: held gesture reach retains over scope but ignores field admission
- confidence: sure

## A deferred handle can receive a reentrant move before the move that started it
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:73 (deferredStart.onMove)
- scenario: A thresholded action crosses on a move at A. Its returned handle's subscribe calls the listener synchronously. A dispatcher subscriber drives another move at B, as a host can do with the held-pointer feed after scrolling. inner has already been assigned and starting has been cleared, so the nested move reaches the handle at B before the outer move reaches it at A. A preview that tracks the last move jumps backward, although the accumulated trail puts A before B.
- evidence: read
- severity: low
- fix:
- size: function
- cause: moves can reach the inner handle during subscription setup
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/deferredStart.ts
packages/routing/src/interactions/dispatcher/dispatchCore.ts
packages/routing/src/interactions/dispatcher/dispatchRecord.ts
packages/routing/src/interactions/dispatcher/dispatchTrace.ts
packages/routing/src/interactions/dispatcher/dispatcher.ts
packages/routing/src/interactions/dispatcher/dispatcherApi.ts
packages/routing/src/interactions/dispatcher/dispatcherWatch.ts
packages/routing/src/interactions/dispatcher/firstSeen.ts
packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
packages/routing/src/interactions/dispatcher/gestureFacts.ts
packages/routing/src/interactions/dispatcher/gestureIds.ts
packages/routing/src/interactions/dispatcher/gestureRecord.ts
packages/routing/src/interactions/dispatcher/gestureRun.ts
packages/routing/src/interactions/dispatcher/handOff.ts

<!-- done: 11 findings, files read: 14 -->
