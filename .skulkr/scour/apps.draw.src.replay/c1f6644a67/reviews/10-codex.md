## Recording restore corrupts inherited paint on a fresh recording
- where: apps/draw/src/recording/useRecording.ts:27 (baselineOf)
- scenario: Record a scene with a mark whose fill or stroke is the supported `'inherit'` sentinel, then play the file. Restore runs the legacy paint migration on the current-format snapshot. The migration treats the sentinel as a CSS color string and wraps it in a paint object, so the mark loses its inherited paint instead of restoring the saved baseline.
- evidence: read
- severity: medium
- fix: apps/draw/src/persistence.ts
- size: function
- cause: current paint sentinels interpreted as legacy colors
- confidence: sure

## A recording with an empty view passes validation and replaces the live scene
- where: apps/draw/src/recordingIO.ts:25 (isSceneSnapshot)
- scenario: Open a recording with a valid saved scene and `view: {}` in its version-2 baseline. The parser accepts it and playback replaces the live scene, then installs a camera with no position or scale. The file should be rejected before playback changes the open drawing.
- evidence: read
- severity: medium
- fix: apps/draw/src/recordingIO.ts
- size: function
- cause: object check accepts incomplete camera payload
- confidence: sure

## Malformed recorded events pass validation and can replay at the canvas origin
- where: apps/draw/src/recordingIO.ts:18 (isRecordedEvent)
- scenario: Open a recording containing `{"type":"pointerdown","t":0,"target":"canvas","clientX":null,"clientY":null}` and a matching malformed release. Both pass validation and the native event constructor converts the null coordinates to zero, so replay can act on the canvas origin. The loader should flag the malformed event before any input is replayed.
- evidence: read
- severity: low
- fix: apps/draw/src/recordingIO.ts
- size: function
- cause: payload fields unchecked
- confidence: sure

## Releasing a compound path silently drops selected groups from the selection
- where: apps/draw/src/releaseCompound.ts:52 (releaseCompoundPaths)
- scenario: Select a group and a separate compound path, then release the compound path. The command replaces the selection with the returned IDs. The untouched group is omitted because it is not a mark, so only the new pieces stay selected despite the function promising to return IDs left whole.
- evidence: read
- severity: low
- fix: apps/draw/src/releaseCompound.ts
- size: line
- cause: early skip drops untouched non-mark nodes
- confidence: sure

## Releasing a compound mark deletes its children
- where: apps/draw/src/releaseCompound.ts:64 (releaseCompoundPaths)
- scenario: Release a compound mark that owns child marks, a structure supported by the scene and Draw's SVG round trip. Removing the original mark removes its subtree, and the replacements contain only the split paths. The unrelated child artwork should survive the release.
- evidence: read
- severity: medium
- fix: apps/draw/src/releaseCompound.ts
- size: function
- cause: subtree removed before its children are preserved
- confidence: sure

## Release is disabled for a subpath opened implicitly after close
- where: apps/draw/src/releaseCompound.ts:36 (hasCompoundPath)
- scenario: Load a drawing whose saved polygon command buffer contains M, L, L, Z, L, L, Z. The line after close opens a second subpath, which `splitSubpaths` recognizes, but the release command stays disabled because the predicate counts only explicit move commands.
- evidence: read
- severity: low
- fix: apps/draw/src/releaseCompound.ts
- size: function
- cause: eligibility and splitting use different subpath boundaries
- confidence: sure

## Releasing a path drops every per-anchor stroke value if a subpath needs an implicit move
- where: apps/draw/src/releaseCompound.ts:14 (strokesOf)
- scenario: Release a polygon with two explicit moves and another subpath opened by a line after close, with widths or colors matching its original anchors. The splitter adds a move for the implicit subpath. The resulting anchor count is larger, so the length check strips valid stroke data from every piece, including pieces whose anchors are unchanged.
- evidence: read
- severity: low
- fix: apps/draw/src/releaseCompound.ts
- size: function
- cause: slicing by output anchor counts ignores inserted anchors
- confidence: sure

## Flush replay remains pending when aborted between frames
- where: apps/draw/src/replay.ts:165 (replayRecording)
- scenario: Start a flush replay, hide the tab while it waits for the next animation frame, and abort it. The frame wait has no abort listener and can remain pending until the tab becomes visible. The replay promise should settle on abort.
- evidence: read
- severity: low
- fix: apps/draw/src/replay.ts
- size: function
- cause: frame wait ignores the abort signal
- confidence: sure

## Replay dispatches an event after its progress callback aborts
- where: apps/draw/src/replay.ts:169 (replayRecording)
- scenario: A caller aborts its controller in `onEvent` to stop before the next event. The abort check has already run, so replay still dispatches that event even though the signal contract forbids dispatch after abort.
- evidence: read
- severity: low
- fix: apps/draw/src/replay.ts
- size: line
- cause: synchronous callback runs after the final abort check
- confidence: sure

## Replay leaves a held gesture behind when stopped during a drag
- where: apps/draw/src/replay.ts:168 (replayRecording)
- scenario: Stop a recording's playback after its synthetic pointerdown and drag moves but before its pointerup. Replay returns without sending a cancellation for the held synthetic pointer, leaving the dispatcher gesture and its preview active. Stopping playback should tear down the pending gesture.
- evidence: read
- severity: medium
- fix: apps/draw/src/replay.ts
- size: function
- cause: replay exit does not release held synthetic input
- confidence: sure

## Line-mode mouse wheel input replays at pixel-mode speed
- where: apps/draw/src/replay.ts:107 (buildWheelEvent)
- scenario: Record a line-mode mouse wheel event such as Firefox's three-line scroll. The live wheel channel normalizes the delta from lines to pixels. The recorder saves the raw delta and replay defaults the mode to pixels, so the same event produces a much smaller pan or zoom.
- evidence: read
- severity: medium
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: function
- cause: wheel delta units are discarded
- confidence: sure

## The background editor shows black for valid non-hex background colors
- where: apps/draw/src/sidebarPanels.tsx:94 (backgroundHex)
- scenario: Open an SVG whose Draw background element has a solid CSS color such as `red`, or reload a session with that background. The canvas uses the stored color, but `toHex8` leaves the name unchanged and the inspector displays opaque black. The control should represent the canvas's actual background and alpha.
- evidence: read
- severity: low
- fix: apps/draw/src/sidebarPanels.tsx
- size: function
- cause: hex-only normalization on a CSS color input
- confidence: sure

## Startup can combine starter artwork with document values from a rejected drawing
- where: apps/draw/src/sceneLoading.ts:45 (loadInitialDoc)
- scenario: Reload a structurally valid saved snapshot with a node on an unknown layer and a red `draw:background` document value. The node loader rejects the drawing and builds the welcome scene, but the independent document loader accepts its values, giving the fresh starter drawing the rejected drawing's red background. Both parts should follow the same load outcome.
- evidence: read
- severity: low
- fix: apps/draw/src/sceneLoading.ts, apps/draw/src/App.tsx
- size: design
- cause: nodes and document values use different snapshot acceptance criteria
- confidence: sure

## Replay draws in a different place when the canvas moves in the window
- where: apps/draw/src/replay.ts:68 (buildPointerEvent)
- scenario: Record a drag, then change the workspace layout so its canvas origin shifts before replay. The baseline restores the camera, but replay sends the original window-relative coordinates to the relocated canvas. The dispatcher subtracts the current canvas offset, so the resulting world points shift. Replaying the same drag should target the same canvas-relative locations.
- evidence: read
- severity: medium
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: design
- cause: events persist client coordinates without their source canvas offset
- confidence: sure

## Replay uses the current tool for gestures recorded without a tool change
- where: apps/draw/src/recording/useRecording.ts:20 (baselineOf)
- scenario: Activate Rectangle, start recording, draw one rectangle, and stop. Activate Hand before playing the saved file. The recording restores its scene and camera but leaves Hand active, so the same drag pans instead of recreating the rectangle. The tool that interpreted the first recorded gesture is missing from the baseline.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/useRecording.ts, apps/draw/src/recorder.ts, apps/draw/src/useEditorAmbient.ts
- size: design
- cause: replay baseline omits active tool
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
