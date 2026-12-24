## A refused Pixels capture leaves the lens blank or showing an old image
- where: packages/forge/src/shell/loupe/pixelsLens.ts:123 (attachPixelsLens)
- scenario: A slow POST returns 503 after a newer status poll has reported availability. captureClient ignores the older answer for source status but still resolves the POST to null. The cell stays mounted with a blank canvas or the previous image and silently ignores the refusal. The cell should show the failed capture, as the one-shot capture path does.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsSource.ts
- size: function
- cause: refused capture discarded
- confidence: sure

## A Live Contrast readout can continuously invalidate itself while the story is idle
- where: packages/forge/src/shell/loupe/liveSource.ts:57 (createWatcher)
- scenario: Enable Contrast on a stationary Live lens. Contrast runs topmostIn, which adds and removes data-fg-color-probe inside the DOM subtree the source observes. The next scheduled notification causes another Contrast snapshot and its subscription increments a React state counter even on Live. The resulting probe mutations schedule the next notification, so the readout keeps hit-testing and rerendering on idle frames.
- evidence: read
- severity: medium
- size: function
- cause: observer treats readout probe attributes as story changes
- confidence: sure

## A Pixels cell reuses a capture when an input object's rendering order changes
- where: packages/forge/src/shell/loupe/pixelsLens.ts:46 (aim)
- scenario: Point a lens successively at two trials of the same story whose config contains the same entries in different insertion order, such as a story rendering a list from Object.entries. Their server capture keys differ and their lists render in different order. aim sorts object keys, so the lens considers the previous image fresh and keeps displaying the first trial's order.
- evidence: read
- severity: medium
- size: line
- cause: lens key discards JSON property order
- confidence: sure

## An oversized Pixels target stops being watched for the resize that would make it capturable
- where: packages/forge/src/shell/loupe/pixelsLens.ts:151 (attachPixelsLens)
- scenario: Pin a Pixels lens on a large trial at 3× until the host exceeds the device-pixel limit. Shrink the trial within the same lab body while keeping its host under the reticle. The failed aim discarded the host and disconnected the per-host ResizeObserver. If the pane resize leaves the body, window, reticle and published story inputs unchanged, the lens stays on the size-limit message after the host fits.
- evidence: read
- severity: medium
- size: function
- cause: payload failure discards the measured host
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

<!-- done: 4 findings, files read: 8 -->
