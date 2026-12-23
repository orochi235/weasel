## Pixels stops watching an oversized trial before it can recover
- where: packages/forge/src/shell/loupe/pixelsLens.ts:151 (measure)
- scenario: A trial under the reticle exceeds the capture box limit at the selected DPR. The lens shows the size error and stops observing the host. Shrinking that same host back within the limit through a layout change confined to the trial cannot wake the lens through its ResizeObserver. Keep observing the hit while its payload is unavailable.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: payload failure discards the observed host
- confidence: sure

## Repeated measures postpone a Pixels capture even when its target stays fixed
- where: packages/forge/src/shell/loupe/pixelsLens.ts:171 (measure)
- scenario: After a lens has captured once, its aimed payload changes and a rest timer starts. Further measures with the same payload before the timer fires cancel and restart it because pending tracks only a running capture. Repeated scroll or resize notifications can postpone the capture of a stationary target indefinitely.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the same-target guard ignores the queued capture
- confidence: sure

## Live readouts keep scheduling themselves through their hit-test attribute
- where: packages/forge/src/shell/loupe/liveSource.ts:50 (createWatcher)
- scenario: Enable a Live Contrast or Token readout over an ordinary document story. Reading the snapshot calls topmostIn, which adds and removes data-fg-color-probe inside the watched subtree. The mutation observer schedules another notification, which asks React to read the snapshot again even when its value is unchanged. An idle readout keeps requesting frames and hit-testing its story.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: watcher reacts to the readout's own temporary mutations
- confidence: sure

## Live lens registry retains the IDs of closed trials that never had a lens
- where: packages/forge/src/shell/loupe/liveLenses.ts:51 (forTrial)
- scenario: Open and close trials repeatedly in a workshop without opening a Live lens. Each trial's LiveCopies or LiveFrameCopies reads its unique ID through forTrial. The registry stores the ID with the shared empty array and never removes it because no lens request changes. Return the stable empty array without caching the ID.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: empty results are cached by trial ID
- confidence: sure

## A pending Pixels capture can finish under the wrong side after a comparison toggle
- where: packages/forge/src/shell/loupe/pixelsLens.ts:171 (measure)
- scenario: While a 1× Pixels capture is pending, select a 1× comparison in Swap view. The rendered payload is unchanged, and LensSlot preserves the cell because its source and DPR are unchanged. The pending guard suppresses the compared side's request. The first capture is then stored under the base side and the lens waits through the rest timer and a second identical POST before the compared side paints.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: pending capture identity omits the side
- confidence: sure

## Files read

packages/forge/src/shell/loupe/capturePayload.ts
packages/forge/src/shell/loupe/conditions.ts
packages/forge/src/shell/loupe/frameScroll.ts
packages/forge/src/shell/loupe/liveLenses.ts
packages/forge/src/shell/loupe/liveSource.ts
packages/forge/src/shell/loupe/loupe.css
packages/forge/src/shell/loupe/pixels.fixture.ts
packages/forge/src/shell/loupe/pixelsLens.ts

<!-- done: 5 findings, files read: 8 -->
