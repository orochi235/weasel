## Jog's stories leave an enabled Play button that does nothing at the last step
- where: packages/ui/src/components/Jog/Jog.stories.tsx:36 (useLive)
- scenario: Scrub the Steps story to step 9 of 9, then press Play. Jog enables the button and calls the story's setter, but the render immediately sets playing back to false. The story should disable playback at that position or start playback from the beginning.
- evidence: read
- severity: low
- size: function
- cause: playback stops at the boundary without coordinating the start control
- confidence: sure

## A pending text draft can move onto an unrelated row with the same text
- where: packages/ui/src/components/ListEditor/entryDraft.ts:25 (useEntryDraft)
- scenario: With idle settling off, edit the first 'cat' in ['cat', 'dog', 'cat'] to 'cats', then have the owner delete that first row while the input stays mounted. The draft transfers to the remaining 'cat' at index 1 and can overwrite it on blur. The draft has lost its original row and should be dropped when the old value did not identify a unique row.
- evidence: read
- severity: medium
- size: function
- cause: draft migration checks uniqueness only in the replacement list
- confidence: sure

## LiveQuantity draws delayed measurements at a stale time
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:39 (followed)
- scenario: Mount a paused duration at host time 0. At 30 seconds deliver a running reading measured at 25 seconds with value 10 seconds and rate 0.001. The first render displays 10 seconds because the preceding paused reading never woke the component. The incoming line has reached 15 seconds by receipt. The timer can catch up on a later frame, after the stale render.
- evidence: read
- severity: medium
- size: function
- cause: updates use the prior draw time and measurement time while omitting host time
- confidence: sure

## LiveQuantity discards an active hold carried by its initial measurement
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:63 (LiveQuantity)
- scenario: Mount a readout with a reading produced by nextReading whose line is at 9 seconds and whose hold is at 10 seconds until the line catches up. The initializer calls nextReading with no preceding reading, which strips the hold and displays 9 seconds. A readout mounting during a hold should display the same 10 seconds as readingAt on the supplied measurement.
- evidence: read
- severity: medium
- size: line
- cause: the initializer regenerates an already-held reading from its bare line
- confidence: sure

## Legend labels overflow narrow panels even when they contain spaces
- where: packages/ui/src/components/Legend/Legend.module.css:16 (.row)
- scenario: Place a legend with the label 'Average response time' in a narrow chart sidebar. The swatch has a fixed width and nowrap keeps the label on one line, so the legend can spill over the chart. The label should wrap within the available width while keeping the swatch beside it.
- evidence: read
- severity: low
- size: line
- cause: rows force unbroken labels
- confidence: sure

## Files read

packages/ui/src/components/Jog/Jog.stories.module.css
packages/ui/src/components/Jog/Jog.stories.tsx
packages/ui/src/components/Jog/Jog.tsx
packages/ui/src/components/Jog/JogAlong.module.css
packages/ui/src/components/Jog/JogAlong.tsx
packages/ui/src/components/Jog/index.ts
packages/ui/src/components/Jog/jogScrub.ts
packages/ui/src/components/KeymapHint/KeymapHint.module.css
packages/ui/src/components/KeymapHint/KeymapHint.stories.tsx
packages/ui/src/components/KeymapHint/KeymapHint.tsx
packages/ui/src/components/KeymapHint/index.ts
packages/ui/src/components/Legend/Legend.module.css
packages/ui/src/components/Legend/Legend.stories.tsx
packages/ui/src/components/Legend/Legend.tsx
packages/ui/src/components/Legend/index.ts
packages/ui/src/components/ListEditor/AddEntry.tsx
packages/ui/src/components/ListEditor/ListEditor.module.css
packages/ui/src/components/ListEditor/ListEditor.stories.tsx
packages/ui/src/components/ListEditor/ListEditor.tsx
packages/ui/src/components/ListEditor/entryDraft.ts
packages/ui/src/components/ListEditor/index.ts
packages/ui/src/components/ListEditor/listEntries.ts
packages/ui/src/components/LiveQuantity/LiveQuantity.module.css
packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx
packages/ui/src/components/LiveQuantity/LiveQuantity.tsx
packages/ui/src/components/LiveQuantity/index.ts
packages/ui/src/components/MenuButton/MenuButton.module.css
packages/ui/src/components/MenuButton/MenuButton.stories.module.css
packages/ui/src/components/MenuButton/MenuButton.stories.tsx

<!-- done: 5 findings, files read: 29 -->
