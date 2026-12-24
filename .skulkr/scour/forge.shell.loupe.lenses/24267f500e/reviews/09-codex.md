## Pixels stops watching a trial whose current size prevents capture
- where: packages/forge/src/shell/loupe/pixelsLens.ts:151 (attachPixelsLens)
- scenario: Place a Pixels reticle over a trial too large for capture at the selected DPR, then resize its pane into the supported range without moving the reticle or resizing the lab body. aim turns BOX_TOO_LARGE into a reason without the hit, so measure unobserves the very host whose resize could make the capture possible. The unavailable message can persist until another event triggers a measure.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts
- size: function
- cause: failed payload drops the hit needed for size observation
- confidence: sure

## A superseded Pixels capture retries even while the grid is already capturing the same image
- where: packages/forge/src/shell/loupe/pixelsLens.ts:128 (attachPixelsLens)
- scenario: Open a Pixels lens with Pixel grid enabled and let the cell's POST start just before the grid's POST for the same side and payload. If the cell's answer arrives first, keep discards it because the grid asked later. measure then schedules another capture even though the grid's shot is already in flight. If the grid's answer takes longer than LENS_REST_MS, the retry supersedes it in turn and the grid and cell can end up using different captures of an animated story.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts, packages/forge/src/shell/loupe/pixelsSource.ts
- size: design
- cause: attached cells and capture readers do not share in-flight work
- confidence: sure

## A stalled capture blocks retries for an unchanged Pixels target
- where: packages/forge/src/shell/loupe/pixelsLens.ts:171 (attachPixelsLens)
- scenario: A dev-server capture POST starts but its response or PNG body stalls, for example while a local proxy connection hangs. The capture client gives POST no deadline. Remeasuring the same trial and payload, even by moving the reticle within it, always finds the pending token and skips scheduling a retry. The lens stays blank or shows the previous capture indefinitely.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts, packages/forge/src/shell/loupe/captureClient.ts
- size: function
- cause: a pending request suppresses retries without a deadline
- confidence: sure

## Live color readouts keep scheduling work on an idle story
- where: packages/forge/src/shell/loupe/liveSource.ts:57 (createWatcher)
- scenario: Enable the Token readout on a Live lens over a stationary story. The readout's external-store snapshot calls topmostIn, which sets and removes data-fg-color-probe on the watched story or copy. The observer treats those writes as story changes and schedules another notification. That notification reads the snapshot again and repeats the writes, even when the text and story are unchanged. Forge's frame scheduler throttles the loop to the frame rate.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/liveSource.ts, packages/forge/src/shell/loupe/tokenChain.ts
- size: function
- cause: the watcher observes mutations made by its own readers
- confidence: sure

## Capture can erase a state field that the story uses as a presence flag
- where: packages/forge/src/shell/loupe/capturePayload.ts:93 (capturePayload)
- scenario: A typechecked story with state { hovered?: string | undefined } initializes { hovered: undefined }, the shape already exercised by capturePayload.test.ts. It checks Object.hasOwn(state, 'hovered') to choose a rendering branch. The main story takes the present branch but captureSnapshot removes the field before checking the JSON round trip, so Pixels renders the absent branch instead of reporting that the state cannot be reproduced.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/capturePayload.ts, packages/forge/src/shell/loupe/capturePayload.test.ts
- size: function
- cause: state normalization erases own-property presence before validation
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
