## Live readouts keep scheduling updates after the story stops changing
- where: packages/forge/src/shell/loupe/liveSource.ts:57 (createWatcher)
- scenario: Enable Token or Contrast on a Live lens aimed at an in-document story. Reading the snapshot calls colorAt, whose hit test sets and removes data-fg-color-probe inside the observed story or copy. Those attribute records trigger another source notification, which runs the subscribed snapshot again and repeats the probe. Forge schedules this on successive frames even for a stationary reticle and unchanged result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the mutation watcher reacts to the readout's temporary probe attributes
- confidence: sure

## Unchanged capture inputs can repeatedly postpone a Pixels capture
- where: packages/forge/src/shell/loupe/pixelsLens.ts:171 (measure)
- scenario: With a Pixels lens waiting to capture a newly aimed story, subsequent remeasurements of the same payload cancel and restart its timer because no request is in flight yet. For example, keep scrolling the lab while a fixed reticle remains over the same large trial with unchanged internal scroll. The lens can retain the previous trial's image for the entire scroll despite the new payload having settled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: debounce tracks measure calls instead of changes to the capture payload
- confidence: sure

## Live lens registry retains IDs of closed trials when no lens requests change
- where: packages/forge/src/shell/loupe/liveLenses.ts:51 (forTrial)
- scenario: In a workshop with no Live lenses open, repeatedly open and close story trials. Each mounted LiveCopies subscriber looks up its new trial ID and caches the shared empty result. Unmount removes the subscription, but the cache retains every ID until a lens request changes, which never happens in this sequence.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty results are cached under IDs that have no retirement path
- confidence: sure

## Pixels capture reinitializes a story whose current state is null
- where: packages/forge/src/shell/loupe/capturePayload.ts:104 (capturePayload)
- scenario: An in-document story uses initialState to start with a selected item and calls its StoryContext setState(null) to clear the selection. StoryTrial seeds only at mount and Live copies show the cleared selection. The Pixels payload sends null, which CapturedStory treats as an instruction to call initialState again, so the screenshot shows the selected item.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/capture/payload.ts, packages/forge/src/frame/capture/CaptureView.tsx
- size: design
- cause: explicit null state shares the capture protocol's initialization sentinel
- confidence: sure

## Pixels cache conflates story states with different object entry orders
- where: packages/forge/src/shell/loupe/pixelsLens.ts:46 (aim)
- scenario: A story renders a list from Object.entries(state), and the user reorders two rows by rebuilding the state object in the new insertion order through setState. The payload and POST preserve the new order, but the lens key sorts keys recursively. The previously cached shot still counts as fresh and displays the old order even after the trial publishes the new state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cache identity erases observable JSON object entry order
- confidence: sure

## A transparent overlay can hide visible text from Live color readouts
- where: packages/forge/src/shell/loupe/loupe.css:73 (color probe selector)
- scenario: Place an absolutely positioned, transparent pointer-events:none decoration over a story's text, such as a selection overlay whose only paint is its border. Aim Token or Contrast inside the border at the text. The probe makes the entire overlay box hittable, and topmostIn selects it. Contrast reports no text and Token can report the host background even though the text is unobscured.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: function
- cause: forced pointer hit testing selects a transparent box before checking what paints there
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

<!-- done: 6 findings, files read: 8 -->
