## Live color readouts keep the frame scheduler active while idle
- where: packages/forge/src/shell/loupe/liveSource.ts:57 (createWatcher)
- scenario: Enable Token or Contrast on a Live lens over an in-document story. The readout's external-store snapshot calls topmostIn, which sets and removes data-fg-color-probe inside the watched subtree. The observer schedules a source notification, the notification rereads the snapshot, and the snapshot mutates the subtree again. A stationary lens keeps doing hit tests and style reads every frame.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/liveSource.ts
- size: function
- cause: the observer treats readout probe mutations as story changes
- confidence: sure

## Pixels reuses a capture when config key order changes what the story renders
- where: packages/forge/src/shell/loupe/pixelsLens.ts:46 (aim)
- scenario: A story renders items using Object.keys(config.items). Hover between two trials of the same story with the same item values inserted in different orders. The endpoint preserves those two orders and explicitly tests for distinct captures, but the lens sorts the keys in its cache key and paints the first trial's image at the second trial.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts
- size: line
- cause: canonical object ordering in the lens cache key
- confidence: sure

## Pixels restores initial state after a story explicitly clears its state
- where: packages/forge/src/shell/loupe/capturePayload.ts:107 (capturePayload)
- scenario: Use the Counter in StoryTrial.test.tsx, whose clear button writes null and whose initializer returns a count. After clear, Live shows “clicks: empty”. Pixels sends the explicit null without distinguishing it from an initialization request, so CaptureView calls initialState and shows “clicks: 6”.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/capturePayload.ts, packages/forge/src/vite/capture/payload.ts, packages/forge/src/frame/capture/CaptureView.tsx
- size: design
- cause: the capture contract conflates explicit null with a request for initial state
- confidence: sure

## Unrelated trial updates can indefinitely postpone a settled Pixels capture
- where: packages/forge/src/shell/loupe/pixelsLens.ts:171 (attachPixelsLens)
- scenario: After the first capture, move the lens to another stationary story and stop. Keep a separate trial publishing state more often than every 250 ms, such as an interactive trial receiving drag updates. usePixelsSource remeasures all lenses at each publish. The target payload key stays identical, but pending is null until the timer fires, so each update restarts the wait and the image of the previous story stays up.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts
- size: function
- cause: repeated measurements of the same target replace its scheduled capture
- confidence: sure

## Pixel grid and capture use different spacing for fractional screenshot bounds
- where: packages/forge/src/shell/loupe/pixelsLens.ts:65 (paint)
- scenario: Inspect a host with a fractional CSS width, such as the 320.25 px box covered by capturePayload.test.ts, at capture DPR 2 with the pixel grid enabled. The screenshot has a whole number of raster columns. GridCanvas derives each column's width from the exact CSS box divided by that integer count, but paint uses exactly 1 / 2 host px per column. The lines drift relative to the displayed pixel boundaries, particularly near the right edge at higher magnification.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/pixelsLens.ts, packages/labkit/src/loupe/lens/GridCanvas.tsx
- size: function
- cause: nominal capture DPR and measured bitmap density are used independently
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
