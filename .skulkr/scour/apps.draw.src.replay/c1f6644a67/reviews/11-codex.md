## Recording import accepts a camera that cannot be restored
- where: apps/draw/src/recordingIO.ts:25 (isSceneSnapshot)
- scenario: Open a recording with a valid saved scene and a view containing x, y and zoom but no scale → replay loads the scene and installs a view that canvas code cannot read. The importer should normalize a supported legacy view or reject it before loading the scene.
- evidence: read
- severity: medium
- fix: apps/draw/src/recordingIO.test.ts
- size: function
- cause: validation checks object presence but omits the camera fields
- confidence: sure

## Invalid event coordinates can fail replay after it has changed the drawing
- where: apps/draw/src/recordingIO.ts:18 (isRecordedEvent)
- scenario: Open a JSON recording with a valid baseline and a later pointermove whose clientX is a nonnumeric string → import succeeds, the baseline and preceding events run, then PointerEvent construction fails converting clientX to a finite double. Import should reject the invalid event before replay starts.
- evidence: read
- severity: low
- fix: apps/draw/src/recordingIO.test.ts
- size: function
- cause: event validation checks only the type tag and time
- confidence: sure

## Release is disabled for paths with an implicit subpath after close
- where: apps/draw/src/releaseCompound.ts:36 (hasCompoundPath)
- scenario: Load a saved polygon command stream containing M, L, Z, L with no explicit M after Z → Release Compound Path is disabled although the splitter identifies a second subpath after Z and would release it.
- evidence: read
- severity: low
- fix: apps/draw/src/releaseCompound.test.ts
- size: function
- cause: eligibility counts explicit moves but splitting also recognizes implicit subpath starts
- confidence: sure

## Releasing a compound mark deletes its children
- where: apps/draw/src/releaseCompound.ts:64 (releaseCompoundPaths)
- scenario: Select a compound mark with children, a tree shape Draw can round-trip through SVG → releasing removes the mark's subtree and inserts only its own subpaths. The children disappear even though they were outside the requested split.
- evidence: read
- severity: medium
- fix: apps/draw/src/releaseCompound.test.ts
- size: function
- cause: recursive removal of a mark treated as a leaf
- confidence: sure

## Releasing a compound path drops groups from a mixed selection
- where: apps/draw/src/releaseCompound.ts:52 (releaseCompoundPaths)
- scenario: Select a group alongside a compound path and release → the caller replaces the selection with the returned IDs, so the group becomes deselected even though it was left whole.
- evidence: read
- severity: low
- fix: apps/draw/src/releaseCompound.test.ts
- size: line
- cause: non-mark nodes are skipped before their IDs can be retained
- confidence: sure

## Stopping replay mid-drag leaves the dispatcher holding the pointer
- where: apps/draw/src/replay.ts:167 (replayRecording)
- scenario: Start playing a recording of a drag, then press Stop before its recorded pointerup → replay returns with the synthetic press still held by the canvas dispatcher. The drag can keep its preview and release listeners until an unrelated input cancels it. Stopping should unwind the in-flight gesture.
- evidence: read
- severity: medium
- fix: apps/draw/src/replay.test.ts
- size: function
- cause: abort exits without canceling the dispatched presses
- confidence: sure

## Aborting a flush replay does not interrupt its frame wait
- where: apps/draw/src/replay.ts:165 (replayRecording)
- scenario: Hide the tab during a flush replay while it waits for a frame, then abort its signal → the replay promise stays pending until the browser delivers another frame. The abort contract promises to cut a wait short.
- evidence: read
- severity: low
- fix: apps/draw/src/replay.test.ts
- size: function
- cause: the frame wait ignores the abort signal
- confidence: sure

## An abort from the event callback still dispatches that event
- where: apps/draw/src/replay.ts:169 (replayRecording)
- scenario: Use onEvent to abort before an event that would edit the scene → replay still dispatches that event because it checked the signal only before calling onEvent.
- evidence: read
- severity: low
- fix: apps/draw/src/replay.test.ts
- size: line
- cause: cancellation is checked before a callback that can abort
- confidence: sure

## Recorded line and page wheel deltas replay as pixels
- where: apps/draw/src/replay.ts:106 (buildWheelEvent)
- scenario: Record a wheel event with deltaMode 1 and deltaY 3, as a line-based mouse can produce → the dispatcher converts the original to 48 pixels, but the replay scrolls by only 3 pixels because the reconstructed event defaults to pixel mode.
- evidence: read
- severity: medium
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.test.ts
- size: function
- cause: wheel units are dropped during capture and reconstruction
- confidence: sure

## The first replayed press can use the pre-replay camera
- where: apps/draw/src/recording/useRecording.ts:28 (baselineOf, as wired by useRecording)
- scenario: Play a recording whose first event presses a shape while the current view is panned or zoomed differently from the baseline → restoring the scene is synchronous, but Draw's camera setter queues a React render. Replay resumes after a microtask and can hit-test that press before the controlled camera commits, missing the recorded shape.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/session.ts, apps/draw/src/recording/useRecording.test.ts
- size: function
- cause: baseline restore completes before the camera update commits
- confidence: likely

## A named document background appears black in Properties
- where: apps/draw/src/sidebarPanels.tsx:94 (backgroundHex)
- scenario: Reopen a legacy document whose stored backgroundColor is "red", then select the Background row → the background still renders red while the alpha color field displays opaque black. The conversion should retain the actual CSS color when presenting it as hex.
- evidence: read
- severity: low
- fix: apps/draw/src/sidebarPanels.test.tsx
- size: function
- cause: non-hex colors fall through to the black placeholder
- confidence: sure

## An invalid saved background value can prevent Draw from opening
- where: apps/draw/src/sceneLoading.ts:47 (loadInitialDoc)
- scenario: Reload a saved scene whose doc contains a numeric draw:background value → the loader passes it through as the scene background. Properties calls backgroundHex on it, and toHex8 throws when it tries startsWith. The loader should fall back to a valid background value.
- evidence: read
- severity: low
- fix: apps/draw/src/sceneLoading.test.ts
- size: line
- cause: stored document background is accepted without checking its type
- confidence: sure

## Last used tool offers tools that are unavailable at startup
- where: apps/draw/src/registry/toolEnumSource.ts:10 (toolEnumSources)
- scenario: In Normal mode, open Last used tool → Sand is offered even though the palette hides it and its anchor-editing capability is unavailable in Normal mode. The preference accepts a tool that cannot operate in the mode Draw starts in.
- evidence: read
- severity: low
- fix: apps/draw/src/Editor.tsx, apps/draw/src/registry/toolEnumSource.test.ts
- size: function
- cause: the resolver filters presentation flags but ignores mode eligibility
- confidence: sure

## A locked child can make the enabled Release command throw
- where: apps/draw/src/releaseCompound.ts:32 (hasCompoundPath)
- scenario: Select an unlocked compound mark that has a locked child → Release is enabled, then scene.remove checks the whole removal closure and throws on the child. The command should avoid the prohibited removal.
- evidence: read
- severity: low
- fix: apps/draw/src/releaseCompound.test.ts
- size: function
- cause: eligibility omits the lock checks required by the edit
- confidence: sure

## Old recording baselines bypass Draw's page migration
- where: apps/draw/src/recording/useRecording.ts:27 (baselineOf)
- scenario: Play an older recording whose scene stores its pages in the core:pages document value → replay loads the old document value directly, while normal session loading converts those pages to page nodes. The replayed scene lacks the page nodes Draw uses for placement and clipping.
- evidence: read
- severity: low
- fix: apps/draw/src/persistence.ts, apps/draw/src/recording/useRecording.test.ts
- size: function
- cause: baseline restoration decodes and migrates paint but bypasses page adoption
- confidence: sure

## Files read
apps/draw/src/recording/useRecording.ts
apps/draw/src/recordingIO.ts
apps/draw/src/registry/RegistrySelect.tsx
apps/draw/src/registry/toolEnumSource.ts
apps/draw/src/registry/types.ts
apps/draw/src/releaseCompound.ts
apps/draw/src/replay.ts
apps/draw/src/saveSvg.ts
apps/draw/src/sceneLoading.ts
apps/draw/src/sessionRecords.ts
apps/draw/src/sidebarPanels.tsx
<!-- done: 15 findings, files read: 11 -->
