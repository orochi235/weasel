## A rate drag cut off by a hold leaves the previewed rate in force, because the putback is refused
- where: packages/ui/src/components/Transport/Transport.tsx:119 (Transport)
- scenario: with `rate` 1, the user drags the rate slider to 4 (each detent reaches `onRateChange` live), and before release `disabled` or `readOnly` becomes true (by prop or a surrounding scope). The nested slider cancels its edit and sends the starting rate, 1, back through `onRateChange`. `hold.callbacks` classes `onRateChange` as a commit with stem `onRate`; nothing ever previewed under that stem, and the gate is already held, so the call is dropped. The rate stays 4 though the edit was canceled. A scrub cut off the same way is put back, because `onSeek` is listed in `free` for exactly this reason; the rate slider needs the same.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/Transport.tsx
- size: line
- cause: live preview callback named `…Change` gated as a commit, not listed `free`
- confidence: sure

## The transport stays stopped and stale when its timeline is resumed or re-paced through the animator
- where: packages/ui/src/components/Transport/useTimelinePlayback.ts:38 (useTimelinePlayback)
- scenario: a timeline made with `cancelKey: 'k'` is shown in `<AnimatedTransport>`. `animator.pauseKey('k')` pauses it, and the frame loop sees `advancing()` false and stops. `animator.resumeKey('k')` then plays it again, but the animator's `pace` changes the table row without the handle's `subscribePlayback` firing, so nothing renders or restarts the loop: the button still says Play and the playhead stands still while the timeline runs. The same happens for an `autoplay: false` timeline started by `resumeKey`, for `setTimeScaleByKey` on a paused or zero-rate one (the Rate shown is stale), and for `animator.setTimeScale(-1)` while the timeline is paused (the Reverse switch, which reads the animator's direction, stays off). Every one of these is part of what `playbackKey` compares, but the store is never told.
- evidence: read
- severity: medium
- fix: packages/animator/src/timeline/createTimeline.ts, packages/animator/src/timeline/entry.ts, packages/ui/src/components/Transport/useTimelinePlayback.ts
- size: function
- cause: animator-level playback changes never emit `playbackChanged`; the hook relies on it alone while idle
- confidence: sure

## A reading wider than the sampled ones is not kept, so the readout narrows again after it
- where: packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)
- scenario: `useReadoutBounds` is given only the readings at the two ends and at the tenths; the reading on show (`shown`) is never added to what it keeps. With a `formatTime` naming chapters, a long name that shows only around 3.3s of 10s widens the cell, then the cell shrinks when the next reading replaces it, moving the scrub bar each time. The default readout does it too for an endless timeline: only `0.00s / ∞s` and the infinite reading are sampled, so it widens at 10s and 100s and shrinks on a seek to 0. `TransportProps.formatTime` says the cell "never shrinks while mounted", and PlayheadReadout's doc says it is as wide as the readings "it has shown since mounting".
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Transport/Transport.tsx, packages/ui/src/components/Transport/readoutBounds.ts
- size: function
- cause: shown reading not passed to the kept set
- confidence: sure

## The readout's sizer evicts its widest reading after 64, so the cell shrinks while mounted
- where: packages/ui/src/components/Transport/readoutBounds.ts:21 (useReadoutBounds)
- scenario: each distinct duration contributes up to 11 new strings, since the default readout contains the end time. Dragging a timeline's last key from 12s down to 9s changes the duration on every move; after about six durations the set passes 64 and `slice(-KEPT)` drops the oldest strings, which are the widest (`12.00s / 12.00s`). The cell then narrows mid-drag, against "never shrinks while mounted" and "the cell only grows". Eviction goes by age where it should spare the widest.
- evidence: read
- severity: low
- size: function
- cause: bounded cache evicts by insertion order, not by width
- confidence: sure

## An endless timeline calls `formatTime` with an infinite playhead that is never shown
- where: packages/ui/src/components/Transport/readoutBounds.ts:14 (useReadoutBounds)
- scenario: with `duration: Infinity`, the tenths are skipped but `read(start + duration)` still runs, so `formatTime` is handed `playhead: Infinity`, a time an endless timeline never reaches. A formatter correct for every real playhead, such as `({ playhead }) => new Date(playhead).toISOString().slice(14, 19)`, throws a RangeError and takes the transport down at mount. An mm:ss formatter built on division and remainder returns `Infinity:NaN`, which permanently sizes the cell too wide. Only the finite end should be sampled.
- evidence: read
- severity: low
- size: line
- cause: end sample taken outside the `Number.isFinite(duration)` check
- confidence: sure

## The rate readout rounds to two decimals, so it names a rate the timeline is not running at
- where: packages/ui/src/components/Transport/TransportRate.tsx:8 (RATE)
- scenario: `rates={[0.125, 0.25, 0.5, 1]}`, or a handle whose `timeScale()` is 0.125, reads `0.13x` and is spoken `0.13 times`; a rate of 0.004 reads `0x`, as if stopped, and 0.999 reads `1x` beside the real `1x` detent. `multiplier({ symbol: 'x' })` defaults to at most two decimals. `detentRates` gives an off-list rate its own detent precisely so the thumb is not labeled with a rate the timeline is not running at, and the rounding brings that back.
- evidence: read
- severity: low
- size: line
- cause: multiplier display left at its default of two places
- confidence: sure

## Files read
packages/ui/src/components/Transport/AnimatedTransport.tsx
packages/ui/src/components/Transport/Transport.module.css
packages/ui/src/components/Transport/Transport.stories.module.css
packages/ui/src/components/Transport/Transport.stories.tsx
packages/ui/src/components/Transport/Transport.tsx
packages/ui/src/components/Transport/TransportRate.tsx
packages/ui/src/components/Transport/index.ts
packages/ui/src/components/Transport/readoutBounds.ts
packages/ui/src/components/Transport/timeText.ts
packages/ui/src/components/Transport/timelineHandle.fixtures.ts
packages/ui/src/components/Transport/useTimelinePlayback.ts

<!-- done: 6 findings, files read: 11 -->
