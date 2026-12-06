## Playing a recording replaces the open drawing and clears its undo history, with no way back
- where: apps/draw/src/recording/useRecording.ts:27 (baselineOf → restore)
- scenario: user has an unsaved drawing with undo history, presses Play and picks a recording → `restore` calls `scene.loadState(...)`, which replaces every node and clears undo/redo (types.ts:338 "History (undo/redo) is cleared"). After the replay ends (or is stopped), the user's drawing is gone and Cmd+Z cannot bring it back; autosave then persists the replayed scene. Should snapshot the pre-play state and restore it when the replay ends, or at least confirm before replacing.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/useRecording.ts, apps/draw/src/recording/session.ts
- size: function
- cause: replay baseline loaded over the live document, no pre-play save
- confidence: likely

## A non-hex background color reads as opaque black in the alpha color leaf
- where: apps/draw/src/sidebarPanels.tsx:93 (backgroundHex)
- scenario: background stored as `rgb(255,255,255)`, `white` or `transparent` (toHex8 passes any non-`#` string through unchanged, hexAlpha.ts:13) → `backgroundHex` returns `#000000ff`, so the document color control shows black instead of the real color, and an edit from it starts from black. Should convert through the paint package's CSS color parser before falling back.
- evidence: read
- severity: low
- fix: apps/draw/src/sidebarPanels.tsx
- size: line
- cause: toHex8 only normalizes hex input
- confidence: likely

## Replayed pointermoves carry `button: 0` instead of -1
- where: apps/draw/src/replay.ts:72 (buildPointerEvent)
- scenario: the recorder omits `button` on moves (recorder.ts:199-207), so every replayed move is built with `button: rec.button ?? 0`, i.e. "main button changed" rather than the spec's -1 "no button change" that real moves carry. A handler that reads `button` on move (chorded-button detection, a second button pressed mid-drag) sees a different event than the live one.
- evidence: read
- severity: low
- fix: apps/draw/src/replay.ts
- size: line
- cause: down/up default reused for moves
- confidence: likely

## A recording whose baseline lacks `view` replaces the scene, then throws half-restored
- where: apps/draw/src/recordingIO.ts:121 (asRecording); apps/draw/src/recording/useRecording.ts:27 (restore)
- scenario: `asRecording` checks only that `scene` is an object or null, not that it is a `SceneSnapshot` (`version: 2`, `scene`, `view`). A file whose scene object has no `view` (hand-edited, or an older baseline shape) passes; `restore` runs `loadState` (document replaced, history cleared) and then `setView(undefined)`, which fails, so the play toast reports failure after the drawing was already replaced. Events' `t` is likewise unchecked, so a non-numeric `t` reaches `sleep(NaN)`. Validate the baseline's shape and each event's `t` before anything is restored.
- evidence: read
- severity: low
- fix: apps/draw/src/recordingIO.ts
- size: function
- cause: baseline shape not validated on load
- confidence: likely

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

<!-- done: 4 findings, files read: 11 -->
