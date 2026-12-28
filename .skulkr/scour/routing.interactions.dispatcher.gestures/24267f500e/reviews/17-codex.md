## A drag watch can send an old pointer event to a replacement drag
- where: packages/routing/src/interactions/dispatcher/handOff.ts:25 (pumpDrag)
- scenario: A custom drag watch calls cancelAll during sampled and starts a replacement in the same pointer slot. On a move, the replacement receives the old move even though its own trail did not record it. On a release with a new terminal sample, the replacement can be committed by the old release. The old event should stop when its sampled callback replaces the record.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: slot re-read after a user callback without checking record identity
- confidence: sure

## A wheel claimed by an ongoing gesture disappears from the dispatch trace
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:141 (handleRouted)
- scenario: Watch the trace while dragging with an ongoing handle whose onWheel returns true. The wheel is handled, but the dispatcher returns before creating a trace entry. The trace contract covers this input and provides the in-flight skipped reason for an input taken ahead of the bindings, so the handled wheel should appear with that reason.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: early pump return bypasses trace construction
- confidence: sure

## An end mapping callback can make a pointer release end the wrong handle
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:70 (endGesture)
- scenario: A host's clientToLocal mapping synchronously cancels the gesture while mapping its release, for example when a view is being removed. endGesture checks the old slot, then runs the mapping, then takes whatever occupies the slot. If cancellation opened a replacement, that handle receives the old commit. If the slot is empty, runOnEnd catches and logs a TypeError from the absent handle. The release should only end the gesture it found.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: slot identity unchecked across host mapping
- confidence: likely

## Reusing a panel id can route a held pointer into its replacement panel
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:281 (createDispatchCore)
- scenario: Press in a panel, then replace it with a new panel using the same view id before the next pointer event. The resolver has only the id and still returns it, and targetOf picks the new panel's dispatcher and coordinate mapping. For a press still buffered when the panel changed, the old press can open a drag on the new dispatcher and then pump it in the replacement panel's coordinates. The removed view's pointer should follow the documented root fallback. That ruling covers unmounts, and the id reuse here prevents the unmount from being recognized.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: pointer pins preserve the resolver but omit the dispatcher's identity
- confidence: sure

## Channel switches promise to remove listeners that still activate keyboard scope
- where: packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts:311 (UseGestureDispatcherOptions.channels)
- scenario: Mount a dispatcher with pointer, hover, wheel, pinch, contextMenu, ingest and carry all false and leave keyboard enabled. Clicking the canvas still gives it the keys because attachInput installs scope-activation pointerdown and pointer-over listeners independently of the gesture channel switches. A caller relying on the channels documentation expects those listeners to be unattached and the previous canvas to keep the keys. The options should describe scope activation and pointer tracking independently of gesture dispatch.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: channel documentation conflates gesture listeners with scope tracking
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

<!-- done: 5 findings, files read: 14 -->
