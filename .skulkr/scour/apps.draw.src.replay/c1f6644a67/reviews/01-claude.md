## A recording's events are accepted without a numeric `t`, so realtime replay loses its pacing
- where: apps/draw/src/recordingIO.ts:18 (isRecordedEvent)
- scenario: a hand-edited or third-party recording whose events lack `t` (or carry it as a string) passes `asRecording`, which checks only `type`. In `replayRecording`'s realtime mode `sleep(ev.t - prevT)` then gets `NaN`: `NaN <= 0` is false, so `after(NaN)` runs `setTimeout(NaN)`, which fires at once. Every event lands in one burst with no error. A string `t` such as `"120"` happens to subtract correctly. The loader should reject an event without a finite `t`, as it already rejects an unknown `type`.
- evidence: read
- severity: low
- fix: apps/draw/src/recordingIO.ts
- size: line
- cause: validation checks type only
- confidence: sure

## Flush-mode replay cannot be stopped while its tab is hidden
- where: apps/draw/src/replay.ts:31 (rafTick)
- scenario: in `mode: 'flush'`, between events the loop awaits `rafTick()`, which ignores `signal`. If the tab is in the background, `requestAnimationFrame` never fires, so aborting the replay (Stop, or unmounting) leaves the promise pending and the loop suspended until the tab is shown again, when it wakes, sees the abort and returns. Realtime mode's `sleep` is cut short by the abort, as `ReplayOptions.signal` says every wait is ("a wait in progress is cut short"); flush mode's wait is not.
- evidence: read
- severity: low
- fix: apps/draw/src/replay.ts
- size: function
- cause: rAF wait ignores the abort signal
- confidence: sure

## A hover move from a pen or second pointer replays as mouse pointer 1
- where: apps/draw/src/replay.ts:64 (buildPointerEvent)
- scenario: with the `full` recording profile, hover moves are recorded while no press is held. The recorder (`recorder.ts:205`) then leaves out `pointerId` and `pointerType`, because `latest` is undefined. On replay `held.of` finds no press, so the move is built as `pointerType: 'mouse'` and `pointerId: 1`. A pen hover (Chrome gives it an id other than 1) replays as a mouse hover on a different pointer. Hover feedback and any per-pointer tracking that keys on id or type then differs from the session that was recorded. The fallback defaults stand in for fields the recorder never claimed were implied.
- evidence: read
- severity: low
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: line
- cause: omitted fields defaulted when no press is held
- confidence: likely

## `backgroundHex` turns a non-hex background into black
- where: apps/draw/src/sidebarPanels.tsx:94 (backgroundHex)
- scenario: `toHex8` returns any color that doesn't start with `#` unchanged, so a background of `white`, `rgb(…)` or `transparent` falls through to `'#000000ff'`. `loadDoc`'s legacy `parseDoc` accepts any non-empty string as `backgroundColor`, so such a value can reach the Properties panel, where the background field then shows opaque black instead of the real color. Editing any other field there can write that black back. The fallback should convert the CSS color, not swap in black.
- evidence: read
- severity: low
- fix: apps/draw/src/sidebarPanels.tsx
- size: line
- cause: hex-only normalization with black fallback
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
