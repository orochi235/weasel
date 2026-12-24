## A full recording keeps throttle entries for departed hover pointers
- where: packages/replay/src/moveSampler.ts:29 (keeps)
- scenario: A long full-profile recording on a pen-enabled device receives a move from a pen entering hover range, then the pen leaves without touching down. When the browser assigns a new pointer ID on reentry, each such visit leaves another timestamp in lastMoveT until recording stops. There is no corresponding up or cancel for these hover-only visits.
- evidence: read
- severity: low
- fix: packages/replay/src/pointerLog.ts, packages/replay/src/recorder.ts
- size: design
- cause: no hover lifetime for per-pointer throttle entries
- confidence: likely

## A replay misses canvas context-menu actions
- where: packages/replay/src/recorder.ts:17 (POINTER_TYPES)
- scenario: Right-click a canvas with a contextmenu binding, as exercised by the routing context-menu tests. The live action receives the native contextmenu. Recording keeps only the button press and release, and replay dispatches those synthetic events without a contextmenu, so the bound action never runs.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/eventRecords.ts, packages/replay/src/recordingIO.ts, packages/replay/src/replay.ts
- size: design
- cause: native contextmenu omitted from the event vocabulary
- confidence: sure

## Window capture records typing inside shadow-root text fields
- where: packages/replay/src/recorder.ts:24 (ownerOf)
- scenario: Embed a canvas and an editable input in an open shadow root, then type an ordinary letter while recording. At the window listener the composed key event's target is the shadow host. The recorder treats it as a page key and saves the letter, which can run a canvas shortcut during replay. The editable control is visible in the composed path and its typing should be excluded.
- evidence: read
- severity: medium
- size: function
- cause: key ownership uses the retargeted event target
- confidence: sure

## Stopping from an event-count subscriber can save an unclaimed text-field chord
- where: packages/replay/src/recorder.ts:150 (handleKey)
- scenario: Subscribe to stop at a fixed event count. Type an unbound function key in an input as the event that reaches the limit. The recorder emits the count before adding the chord to the pending list. The subscriber calls stop, which sees no pending chord and returns it in the saved recording. The stale pending entry is then added after stop.
- evidence: read
- severity: low
- size: function
- cause: pending chord registered after subscriber notification
- confidence: sure

## Losing window focus can leave a replayed hold active across later input
- where: packages/replay/src/recorder.ts:128 (handleBlur)
- scenario: Hold Space for temporary pan, switch windows, release Space in the other window, then return and draw. The live dispatcher releases held keys when it loses focus, but the recording logs no corresponding release. Replay keeps Space down during the later drawing events and releases it only during final cleanup.
- evidence: read
- severity: medium
- size: function
- cause: blur closes pointer gestures only
- confidence: likely

## Modified versions of the record key are silently dropped
- where: packages/replay/src/session.ts:70 (createRecordingSession)
- scenario: Use F9 to record and bind Shift+F9 to a separate action. Shift+F9 runs that action and leaves recording active, because the Record binding matches unmodified F9. The recorder skips the chord anyway, so replay omits the action.
- evidence: read
- severity: medium
- fix: packages/replay/src/canvas.ts
- size: function
- cause: skip predicate matches key identity without the binding's modifiers
- confidence: sure

## Replacing an attachment leaves the old recording or replay running
- where: packages/replay/src/session.ts:74 (attach)
- scenario: Start recording on element A and attach element B before invoking A's cleanup, an order the attachment contract supports. The old cleanup becomes a no-op and the recorder still listens to A while classifying events against B. A replay already running also continues to dispatch to A. Replacing A should end its active capture or playback.
- evidence: read
- severity: medium
- size: function
- cause: attachment replacement invalidates cleanup without releasing active work
- confidence: sure

## Aborting synchronously during preparation can strand playback
- where: packages/replay/src/replay.ts:60 (untilAborted)
- scenario: A beforeFirstEvent callback aborts its controller synchronously and returns a pending readiness promise, for example when restoring the baseline causes the replay surface to unmount. The abort fires before untilAborted subscribes. Replay waits for readiness even though the contract says abort cuts that wait short.
- evidence: read
- severity: medium
- size: function
- cause: abort checked before calling host preparation only
- confidence: sure

## Framed recordings report the embedding viewport dimensions
- where: packages/replay/src/recorder.ts:164 (start)
- scenario: From the parent page, create an input recorder over a same-origin 400-by-300 iframe canvas in a 1200-by-800 parent. Captured coordinates and keyboard listeners belong to the iframe but the saved viewport comes from the parent, giving readers incorrect capture dimensions.
- evidence: read
- severity: low
- size: function
- cause: viewport metadata reads the ambient window
- confidence: sure

## A full recording never ends a hover when the pointer leaves
- where: packages/replay/src/recorder.ts:17 (POINTER_TYPES)
- scenario: Move over a canvas affordance with a hover binding, then move straight onto the toolbar and stop recording. The live routing listener clears the hover on pointerleave. Full replay dispatches the last canvas move, never sends pointerleave, and finishes with the hover UI still up.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/eventRecords.ts, packages/replay/src/recordingIO.ts, packages/replay/src/replay.ts
- size: design
- cause: hover exit omitted from the event vocabulary
- confidence: sure

## Capture can miss the off-surface segment of an active gesture
- where: packages/replay/src/recorder.ts:173 (start)
- scenario: Use the documented element-scoped recorder on a surface whose drag handler tracks on the document without pointer capture, or where capture fails. Drag from the element onto a sibling and continue moving before releasing. The live handler receives those moves on the document, but the recording jumps from the last on-surface move to the off-surface release. A freehand or threshold-based gesture can replay differently.
- evidence: read
- severity: medium
- fix: packages/replay/src/pointerLog.ts
- size: function
- cause: document fallback tracks releases but omits held moves
- confidence: sure

## Imported legacy modifier strings turn on modifiers
- where: packages/replay/src/recordingIO.ts:21 (BOOLEAN_FIELDS)
- scenario: Import a plain JSON recording containing a legacy event with ctrlKey set to the string "false". The importer accepts it as a Recording, and decodeModifiers coerces the nonempty string to true. Replay can execute a Ctrl binding for an intended unmodified key. The loader should reject the invalid field as it does for repeat and isPrimary.
- evidence: read
- severity: low
- size: line
- cause: legacy flags omitted from validation
- confidence: sure

## The recording type accepts events its own file reader rejects
- where: packages/replay/src/recording.ts:44 (RecordedEvent)
- scenario: Use the public Recording type to make a simple scripted click with type, time and target, relying on native event coordinate defaults. It typechecks, replays directly at the default position, and serializes, but loading the resulting file throws because both coordinates are required. The type should express which fields each event variant requires, or the persistence and replay paths should agree on defaults.
- evidence: read
- severity: low
- fix: packages/replay/src/recordingIO.ts, packages/replay/src/eventRecords.ts, packages/replay/src/replay.ts
- size: design
- cause: flat event type disagrees with persistence requirements
- confidence: sure

## Files read

packages/replay/src/canvas.ts
packages/replay/src/depSchemaAugmentation.ts
packages/replay/src/eventRecords.ts
packages/replay/src/icons.gen.ts
packages/replay/src/icons.table.ts
packages/replay/src/index.ts
packages/replay/src/moveSampler.ts
packages/replay/src/pointerLog.ts
packages/replay/src/recorder.ts
packages/replay/src/recording.ts
packages/replay/src/recordingIO.ts
packages/replay/src/replay.ts
packages/replay/src/session.ts

<!-- done: 13 findings, files read: 13 -->
