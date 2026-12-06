## Stopping a replay mid-gesture leaves the synthesized pointer pressed
- where: apps/draw/src/replay.ts:163 (replayRecording)
- scenario: Play a recording, then click Play again (session.ts:83 aborts) while a recorded drag is in flight, i.e. after a `pointerdown` and before its `pointerup`. The loop returns at `if (signal?.aborted) return;` and `held` still names the press. No `pointercancel` is dispatched, so the canvas's gesture dispatcher keeps an active drag or marquee with its preview, and that gesture's ongoing action never ends until the user's next real press. A recording that was stopped while a button was held ends the same way on a normal finish. Replay should dispatch a `pointercancel` for every press still in `held` when it aborts or runs out of events.
- evidence: read (session.ts:81-108 aborts through the signal and does no cleanup)
- severity: medium
- fix: apps/draw/src/replay.ts
- size: function
- cause: no teardown for held presses on abort/end
- confidence: likely

## `releaseCompoundPaths` drops non-mark ids from the returned selection
- where: apps/draw/src/releaseCompound.ts:52 (releaseCompoundPaths)
- scenario: Select a group plus a compound path, then run Release compound path. For the group, `node.kind !== 'mark'` hits `continue` before `newIds.push(nid)`, so the group drops out of the selection afterward. The docstring promises "the pieces, and any id left whole". A non-mark id that exists should be pushed as left whole; only ids that are gone should be skipped.
- evidence: read
- severity: low
- size: line
- cause: early `continue` skips the push
- confidence: sure

## `backgroundHex` shows black for a named or functional CSS background color
- where: apps/draw/src/sidebarPanels.tsx:94 (backgroundHex)
- scenario: The document background is `white`, `rgb(255,255,255)` or `transparent`. `toHex8` returns any color without a leading `#` unchanged (packages/paint/src/hexAlpha.ts:13), so the `startsWith('#')` test fails and the color leaf shows `#000000ff` instead of the real color. Editing from there writes black. An invalid 7-character string such as `#gggggg` passes the length check and goes through unnormalized.
- evidence: read
- severity: low
- fix: apps/draw/src/sidebarPanels.tsx (parse through the paint package's CSS color parser rather than toHex8)
- size: line
- cause: toHex8 only normalizes hex input
- confidence: likely

## `asRecording` accepts any object as the baseline scene, so replay fails late
- where: apps/draw/src/recordingIO.ts:121 (asRecording)
- scenario: A hand-edited or truncated recording has `scene: {}`, or a scene with no `view` or `version: 2`. Validation passes, then `beforeFirstEvent` calls `restore`, which calls `loadState(reviveSnapshot(undefined))` and `setView(undefined)`. Either the play fails with an internal error message rather than "not a WeaselDraw recording", or the camera is set to `undefined`. Event `t` is also never checked to be a number. Only reached with hand-edited files.
- evidence: read
- severity: low
- size: line
- cause: shallow validation of nested snapshot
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
