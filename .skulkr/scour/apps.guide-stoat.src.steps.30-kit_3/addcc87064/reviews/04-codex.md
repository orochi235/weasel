## A slow Open can overwrite a newer document
- where: apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)
- scenario: Select a large Stoat save, then open a smaller save while the first file is still being read. The picker releases its guard when a file is selected, so both reads can run concurrently. If the first read finishes last, it replaces the second scene and history. The later Open should take precedence.
- evidence: read
- severity: medium
- size: function
- cause: asynchronous opens have no supersession check
- confidence: sure

## Removing a box can cause the next Add box to reuse a visible label
- where: apps/guide-stoat/src/steps/30-kit/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The remaining count is one, so the new box and the existing box are both labeled Box 2. The generated label should distinguish the two.
- evidence: read
- severity: low
- size: function
- cause: generated label uses live box count
- confidence: sure

## Links point backward when connected boxes partially overlap
- where: apps/guide-stoat/src/steps/30-kit/link.ts:34 (endsOf)
- scenario: Connect two 120-unit-wide boxes and then move the target to the right of the source with their centers 90 units apart on the same horizontal line. Both centers are outside the opposite box, but the source exit is 60 units right of the source center and the target entry is only 30 units right. The arrow points left across the overlap. There is no exposed segment between the two edges to draw.
- evidence: read
- severity: medium
- size: function
- cause: edge intersections are accepted in reverse order
- confidence: sure

## Stoat cannot open documents saved before the Boxes rename
- where: apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)
- scenario: Save the opening document in the previous Boxes chapter app and open the JSON in Stoat. The opening lane stores layout key `boxes:lane`, while Stoat registers only `stoat:lane`. The envelope decodes, then loadState rejects the unknown registry key. The renamed app should still open that saved document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/document.ts
- size: function
- cause: persisted registry keys changed with the app name
- confidence: sure

## Canceling the color slider can replace a gradient with blue
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)
- scenario: Use Recolor until Start receives the document's gradient, then move Start's slider and cancel with Escape. Slider restores its initial thumb value through onInput. The initial value was the fallback index 0, so the handler paints Start blue instead of restoring its original gradient.
- evidence: read
- severity: medium
- size: function
- cause: slider rollback stores a palette index instead of the original fill
- confidence: sure

## The color slider stays interactive after Start is deleted
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:103 (HistoryBar)
- scenario: Delete Start or open a Stoat save with Start deleted, then use the Start's color slider. It still advertises the first palette color and accepts input, but setBoxColor returns without editing anything. The slider should be unavailable while its target is absent.
- evidence: read
- severity: low
- size: line
- cause: slider availability ignores its target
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
