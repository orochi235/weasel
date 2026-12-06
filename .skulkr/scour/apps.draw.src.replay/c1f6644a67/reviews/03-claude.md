## Release compound path deselects every selected non-mark node (groups, pages)
- where: apps/draw/src/releaseCompound.ts:50 (releaseCompoundPaths)
- scenario: select a group and a compound-path mark, run Release compound path → the group's id hits `if (!node || node.kind !== 'mark') continue;` and never reaches `newIds`, so the selection set from the return value drops the group, though the docstring promises "the pieces, and any id left whole". Only a mark that isn't compound gets pushed (line 57).
- evidence: read
- severity: low
- size: line
- cause: early `continue` skips the push for non-mark nodes
- confidence: sure

## Replayed moves lose chorded button changes, because buttons always come from the press
- where: apps/draw/src/replay.ts:64 (buildPointerEvent)
- scenario: hold the left button, then press the right button mid-drag. The browser sends no second pointerdown, only a pointermove with `buttons: 3` (Pointer Events chorded-button rule). The recorder leaves `buttons` off moves (recorder.ts:195), and replay uses `from = press`, so the move replays with `buttons: 1`. A binding or action that reads `buttons` on the move (a right-button chord, or ending a drag when its button is released mid-gesture) does something different on replay than it did live.
- evidence: read
- severity: low
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: function
- cause: assumes `buttons` is constant across a gesture
- confidence: likely

## The recording validator accepts any scene object, so a bad baseline fails during restore with an unclear message
- where: apps/draw/src/recordingIO.ts:121 (asRecording)
- scenario: a file with `"scene": {}` (or a version-1 baseline from an older format) passes the check, since `rec.scene` only has to be an object. Replay then calls `restore(scene)`, which runs `reviveSnapshot(undefined)` and `setView(undefined)` (useRecording.ts:27). It fails partway with an engine error, possibly after the scene has loaded but before the view is set, where it should reject up front saying what the file lacks, as it does for `events` and `version`. `SceneSnapshot.version === 2`, `scene` and `view` are never checked.
- evidence: read
- severity: low
- size: line
- cause: shallow validation of `scene`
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

<!-- done: 3 findings, files read: 11 -->
