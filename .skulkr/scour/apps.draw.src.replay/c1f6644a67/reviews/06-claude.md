## Releasing a compound path drops its per-anchor stroke widths and colors whenever splitting adds an `M`
- where: apps/draw/src/releaseCompound.ts:16 (strokesOf)
- scenario: a polygon path whose later subpath starts without its own `M` (e.g. `M … Z L …`, which `placeSubpaths` reports with a `-1` source for "an added `M`") with `stroke.vertexWidths` set → Release compound path. `total` is summed from the parts, which hold one more anchor than the source, so `vertexWidths.length !== total` and every piece loses its variable widths/colors. The pieces should keep the widths of the anchors they came from (`placeSubpaths` already returns `sources` mapping each part anchor to its source anchor).
- evidence: read (packages/geom/src/paths/splitSubpaths.ts:16-18 documents the added `M`)
- severity: low
- fix: apps/draw/src/releaseCompound.ts
- size: function
- cause: slicing by summed part counts instead of the source-anchor map
- confidence: likely

## A recording whose scene snapshot lacks `view` (or is not version 2) passes validation and breaks on restore
- where: apps/draw/src/recordingIO.ts:121 (asRecording)
- scenario: a file with `"scene": {}` or a hand-edited/older snapshot without `view` → `asRecording` accepts it (only checks object-or-null) → replay's `beforeFirstEvent` calls `restore`, which runs `reviveSnapshot(undefined)` / `setView(undefined)` (apps/draw/src/recording/useRecording.ts:27-28), throwing mid-play or leaving the camera undefined, after the scene may already have been replaced. It should be rejected up front with the same "not a WeaselDraw recording: it has no scene" message the other shape checks give.
- evidence: read
- severity: low
- fix: apps/draw/src/recordingIO.ts
- size: line
- cause: scene snapshot shape unchecked
- confidence: likely

## Event timestamps are not validated, so a recording with a missing or non-numeric `t` replays its events with no pacing
- where: apps/draw/src/recordingIO.ts:17 (isRecordedEvent), apps/draw/src/replay.ts:163 (replayRecording)
- scenario: an event without `t` passes `isRecordedEvent` (it checks only `type`) → `sleep(NaN - prevT)`; `NaN <= 0` is false so `after(NaN)` runs `setTimeout(NaN)`, which fires at once, and `prevT` becomes NaN so every later realtime wait collapses too. The file should either be rejected ("its event N has no time") or the wait treated as 0 explicitly.
- evidence: read (packages/registry/src/after.ts)
- severity: low
- size: line
- cause: event `t` unchecked
- confidence: likely

## Flush-mode replay can't be stopped while its tab is hidden: the rAF yield ignores the abort signal
- where: apps/draw/src/replay.ts:31 (rafTick)
- scenario: a flush replay running in a background tab → rAF is paused, so `rafTick` never resolves; pressing Play again calls `abort()`, but `replayRecording` stays awaiting the frame, so `session.playing` stays true (the finally in apps/draw/src/recording/session.ts:105 never runs) and Record stays disabled until the tab is shown. `sleep` already races the signal; `rafTick` should too.
- evidence: read
- severity: low
- size: function
- cause: rafTick not raced against signal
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
