## A replay that stops with a press or key still held leaves the canvas mid-gesture
- where: apps/draw/src/replay.ts:158 (replayRecording)
- scenario: Play a recording and press Play again (abort) during a drag, or let the session detach (`attach` teardown aborts), or play a recording that was stopped with F9 while the mouse was still down (F9 is skipped, the up never recorded). `replayRecording` returns at `if (signal?.aborted) return;` or at the loop's end with `HeldPresses` still holding the pointerdown, and with any keydown (Space, Shift) never matched by its keyup. No pointercancel/keyup is dispatched, so the dispatcher still owns a gesture: an insert preview or move stays live, and the next real hover acts as a held drag; a synthetic held Space keeps the hand tool engaged. It should dispatch a `pointercancel` for each held press (and keyup for each held key) when it ends early or runs out of events.
- evidence: read
- severity: medium
- fix: apps/draw/src/replay.ts
- size: function
- cause: no release of held input on abort/end
- confidence: likely

## Release Compound Path drops a selected group or non-mark node from the selection
- where: apps/draw/src/releaseCompound.ts:55 (releaseCompoundPaths)
- scenario: Select a group and a compound path, run Release Compound Path. For the group, `if (!node || node.kind !== 'mark') continue;` skips without pushing its id to `newIds`, so the returned selection holds only the pieces and the group is deselected. The doc says the result is "the pieces, and any id left whole"; a mark with a single subpath is kept (`newIds.push(nid)`), a group is not. The skip should push `nid` when the node exists.
- evidence: read
- severity: low
- size: line
- cause: early `continue` skips the keep-whole push
- confidence: sure

## A recording whose scene baseline is not a version-2 snapshot passes validation and fails or corrupts on restore
- where: apps/draw/src/recordingIO.ts:122 (asRecording)
- scenario: `asRecording` accepts any object as `scene`. `baselineOf().restore` then reads `snapshot.scene` and `snapshot.view`; a file whose `scene` lacks them (hand-edited, or a baseline saved as a bare scene) calls `reviveSnapshot(undefined)` and `setView(undefined)` after the play has started, instead of being refused up front with the "not a WeaselDraw recording: it has no scene" message the validator gives for other malformed fields.
- evidence: read
- severity: low
- fix: apps/draw/src/recordingIO.ts
- size: line
- cause: scene shape not checked (version/view)
- confidence: likely

## Replayed events trust a recorded `t` that may not be a number
- where: apps/draw/src/replay.ts:163 (replayRecording) / apps/draw/src/recordingIO.ts:18 (isRecordedEvent)
- scenario: `isRecordedEvent` checks only `type`. An event with `t` missing or a string makes `ev.t - prevT` NaN; `sleep`'s `ms <= 0` guard is false for NaN, so it waits through `after(NaN, …)`, and `prevT` becomes NaN for every later event, so every following delay is NaN too. Validation should require a finite numeric `t` (and `clientX`/`clientY` for pointer events) so the file is rejected with a message rather than replayed with undefined pacing.
- evidence: read
- severity: low
- size: line
- cause: incomplete event validation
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
