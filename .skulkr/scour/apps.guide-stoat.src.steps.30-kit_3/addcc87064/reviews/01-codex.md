## Opening a foreign Weasel document can install data Stoat cannot render
- where: apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)
- scenario: Open a valid Weasel scene envelope with a rectangular mark tagged `role: 'box'` but without Stoat's fill and stroke. The generic decoder checks the envelope and scene structure, and its type parameters only cast the validated result. Stoat replaces the live document and subsequently treats the mark as a box. The color control calls `colorIndexOf`, which dereferences `data.fill.paint` if the mark has id `start`. The command should reject incompatible application data before replacing the current scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/drawBox.ts
- size: function
- cause: unchecked application data at the file boundary
- confidence: sure

## A link reverses direction when its boxes partially overlap
- where: apps/guide-stoat/src/steps/30-kit/link.ts:30 (endsOf)
- scenario: Drag the destination of a horizontal link until two 120-unit-wide boxes have centers 90 units apart. Each center is outside the other box, so both edge tests pass. The source endpoint is 60 units right of its center and the destination endpoint is only 30 units right of that same center. The arrow now points back at the source across the overlap. There is no exposed segment between the facing edges, so the link should be suppressed until the boxes separate.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: checks center containment without checking endpoint order
- confidence: sure

## Add box counts boxes made by unrelated tools and reuses surviving labels
- where: apps/guide-stoat/src/steps/30-kit/edits.ts:43 (addBox)
- scenario: Draw a box with the box tool, then use Add box for the first time. The first lane box is labeled Box 2 and uses the second slot paint because the unrelated drawn box counts as an Add box result. Even without drawing, add Box 1 and Box 2, delete Box 1, then add again. Two live boxes are now labeled Box 2. The sequence should identify the boxes made by Add box and avoid reusing a surviving ordinal.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/drawBox.ts
- size: design
- cause: live count of every non-opening box used as an insertion ordinal
- confidence: sure

## Canceling the color slider can replace a custom fill with blue
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:107 (HistoryBar)
- scenario: Use Paint to give Start a custom color outside the slider palette, then drag the color slider and cancel the pointer gesture. Slider replays the initial thumb through onInput on cancellation. The initial thumb was coerced to index zero, so replay writes blue instead of restoring the custom fill. Cancellation also skips onChange, the only callback that seals the coalescing group.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/edits.ts
- size: function
- cause: live history writes use a lossy slider index as cancellation state
- confidence: sure

## Start's color slider stays interactive after Start is deleted
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)
- scenario: Delete Start and move the still-enabled Start's color slider with the keyboard or pointer. It announces the first palette color, writes nothing because setBoxColor finds no box, and continues to show that color. The control should indicate that it has no target and decline input.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: absent target shares the first color fallback
- confidence: sure

## An earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)
- scenario: Choose a large Stoat file, such as one containing pasted images, then invoke Open again and choose a small file while the first file is still being read. The picker releases its guard as soon as it returns a File. If the small read finishes first, it loads successfully, then the older read replaces the new scene and history and overwrites the status. The most recent Open should determine the resulting document and status.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/commands.ts
- size: function
- cause: async file reads have no request ordering
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/edits.ts
apps/guide-stoat/src/steps/30-kit/file.ts
apps/guide-stoat/src/steps/30-kit/fonts.ts
apps/guide-stoat/src/steps/30-kit/handle.ts
apps/guide-stoat/src/steps/30-kit/label.ts
apps/guide-stoat/src/steps/30-kit/lane.ts
apps/guide-stoat/src/steps/30-kit/link.ts
apps/guide-stoat/src/steps/30-kit/menus.ts
apps/guide-stoat/src/steps/30-kit/pages.ts
apps/guide-stoat/src/steps/30-kit/paint.ts
apps/guide-stoat/src/steps/30-kit/prefs.ts
apps/guide-stoat/src/steps/30-kit/preset.ts
apps/guide-stoat/src/steps/30-kit/properties.ts
apps/guide-stoat/src/steps/30-kit/rulers.ts
apps/guide-stoat/src/steps/30-kit/shell.ts
apps/guide-stoat/src/steps/30-kit/stencilDrop.ts
apps/guide-stoat/src/steps/30-kit/stencilHandler.ts
apps/guide-stoat/src/steps/30-kit/stencils.ts
apps/guide-stoat/src/steps/30-kit/toolbars.tsx
apps/guide-stoat/src/steps/30-kit/tools.ts

<!-- done: 6 findings, files read: 20 -->
