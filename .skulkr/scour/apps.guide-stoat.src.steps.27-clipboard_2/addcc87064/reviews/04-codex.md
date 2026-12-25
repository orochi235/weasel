## The 100% command jumps back to the document origin
- where: apps/guide-stoat/src/steps/27-clipboard/commands.ts:76 (commandsOf)
- scenario: Use Next page to look at page 2, then choose 100%. Assigning HOME_VIEW resets the translation along with the scale, bringing page 1 back into view. Changing magnification to 100% should keep the current subject in view, as the adjacent zoom commands do.
- evidence: read
- severity: medium
- size: line
- cause: replacing the whole view to change zoom
- confidence: sure

## Add box offers to insert into a locked lane
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:32 (canAddBox)
- scenario: Select and lock the lane while it has an empty slot, then open Edit. Add box is still enabled and its handler tries to add children to the locked lane. The command should report that the lane is locked.
- evidence: read
- severity: low
- size: function
- cause: eligibility only checks capacity
- confidence: sure

## Partially overlapping boxes can reverse the connector arrow
- where: apps/guide-stoat/src/steps/27-clipboard/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes with aligned centers and move the target so its center is 90 units to the right of the source. Neither center is inside the other box. The line now runs from source center +60 to source center +30, so its arrow points left even though the target is to the right. Overlapping edge intersections should suppress the link until there is a forward segment.
- evidence: read
- severity: low
- size: function
- cause: no check of intersection order
- confidence: sure

## One locked box stops Recolor from changing any box
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:60 (recolor)
- scenario: Lock Work and run Recolor with Start and Done still editable. The command includes a setData op for Work, so the scene refuses the batch and the editable boxes keep their old colors. The command should cycle the editable boxes or report that it cannot perform the full cycle.
- evidence: read
- severity: medium
- size: function
- cause: recolor collects boxes without checking editability
- confidence: sure

## A box's label stays in its old bounds after resize
- where: apps/guide-stoat/src/steps/27-clipboard/document.ts:44 (label)
- scenario: Drag the right resize handle of Start from its initial width of 120 to 240. The resize edits the box's pose and holds its unselected content in place, so the text still centers in the original 120-wide area. Shrinking likewise leaves text wrapping at its old width. The label should fill the new box, as the document's label helper describes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/document.ts, apps/guide-stoat/src/steps/27-clipboard/edits.ts, apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: design
- cause: label bounds are stored independently of box size
- confidence: sure

## An earlier Open can overwrite a later Open
- where: apps/guide-stoat/src/steps/27-clipboard/file.ts:29 (openFromFile)
- scenario: Open a large Stoat file containing pasted pictures, then initiate another Open and choose a small file while the first file's text read is pending. Each call loads as soon as its read finishes. If the smaller file finishes first, the older request then replaces its scene, history and status. The latest Open should take precedence.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/commands.ts, apps/guide-stoat/src/steps/27-clipboard/file.ts
- size: function
- cause: overlapping opens commit in read completion order
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/clipboard.ts
apps/guide-stoat/src/steps/27-clipboard/commands.ts
apps/guide-stoat/src/steps/27-clipboard/connect.ts
apps/guide-stoat/src/steps/27-clipboard/document.ts
apps/guide-stoat/src/steps/27-clipboard/drawBox.ts
apps/guide-stoat/src/steps/27-clipboard/edits.ts
apps/guide-stoat/src/steps/27-clipboard/file.ts
apps/guide-stoat/src/steps/27-clipboard/fonts.ts
apps/guide-stoat/src/steps/27-clipboard/handle.ts
apps/guide-stoat/src/steps/27-clipboard/label.ts
apps/guide-stoat/src/steps/27-clipboard/lane.ts
apps/guide-stoat/src/steps/27-clipboard/link.ts
apps/guide-stoat/src/steps/27-clipboard/menus.ts
apps/guide-stoat/src/steps/27-clipboard/pages.ts
apps/guide-stoat/src/steps/27-clipboard/paint.ts
apps/guide-stoat/src/steps/27-clipboard/prefs.ts
apps/guide-stoat/src/steps/27-clipboard/preset.ts
apps/guide-stoat/src/steps/27-clipboard/properties.ts
apps/guide-stoat/src/steps/27-clipboard/rulers.ts
apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts
apps/guide-stoat/src/steps/27-clipboard/stencilHandler.ts
apps/guide-stoat/src/steps/27-clipboard/stencils.ts
apps/guide-stoat/src/steps/27-clipboard/tools.ts

<!-- done: 6 findings, files read: 23 -->
