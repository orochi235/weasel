## Box list loses indentation at the fourth nesting level
- where: apps/guide-stoat/src/steps/09-actions/Stoat.css:85 (box list indentation)
- scenario: Repeatedly group the current group with another box until Work has four ancestors. Its row has data-depth="4" and returns to the base indentation instead of appearing under its parent.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/09-actions/SelectionList.tsx
- size: line
- cause: depth-specific rules stop at three
- confidence: sure

## Deleting an early added box makes the next box overlap a surviving box
- where: apps/guide-stoat/src/steps/09-actions/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add another box. The remaining count is one, so the new Box 2 is stacked at the existing Box 2's coordinates while slot one remains empty.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: function
- cause: live count used as slot index
- confidence: sure

## Duplicating opening boxes can fill the Add box quota without using the row
- where: apps/guide-stoat/src/steps/09-actions/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start four times without using Add box. The copies have new ids and retain the box role, so Add box says the row is full while all four insertion slots are unused.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: function
- cause: box origin inferred from exclusion of opening ids
- confidence: sure

## The color slider reports blue after Recolor gives Start a gradient
- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:162 (StoatEditor)
- scenario: Invoke Recolor on the initial scene. Start takes Done's gradient, but the slider claims Start has the blue preset and treats the blue position as its current value.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: function
- cause: out-of-palette fills mapped to the first preset
- confidence: sure

## The color slider accepts input after Start has been deleted
- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:159 (StoatEditor)
- scenario: Delete Start and try its color slider. The control remains focusable and interactive, but setBoxColor drops every input because its target is absent.
- evidence: read
- severity: low
- size: line
- cause: slider ignores target existence
- confidence: sure

## Canceling a color drag can merge it with the next completed drag
- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:164 (StoatEditor)
- scenario: Change Start's color with a drag and press Escape. The slider sends its starting value back through onInput and calls onCancel. The app has already recorded a Color entry and leaves it unsealed. With no intervening history operation, the next drag can coalesce into that entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: design
- cause: live edits write directly to committed history
- confidence: sure

## Canceling a color drag replaces an out-of-palette starting fill
- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:163 (StoatEditor)
- scenario: Use Recolor to give Start the gradient, drag its color thumb to a preset, then press Escape. Slider rollback sends preset index zero, replacing the gradient with blue instead of restoring the original fill.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: function
- cause: rollback restores slider index without preserving the fill
- confidence: sure

## Move group and Turn group stay enabled when the scene refuses the edit
- where: apps/guide-stoat/src/steps/09-actions/commands.ts:32 (commandsOf)
- scenario: Lock the opening group in Paint order, then use Arrange → Turn group. The command checks only that the group exists, so it stays enabled and reaches setPose, whose lock guard throws. The menu should show the command as unavailable.
- evidence: read
- severity: medium
- size: line
- cause: command admission omits effective lock
- confidence: sure

## Rounded boxes can be picked through their unpainted corners
- where: apps/guide-stoat/src/steps/09-actions/drawBox.ts:45 (BOX_PAINTER)
- scenario: Click just inside Start's rectangular pose near a rounded-off corner, outside the painted stroke. The custom painter supplies no silhouette, so point coverage falls back to accepting a point in the pose bounds.
- evidence: read
- severity: low
- size: function
- cause: rounded path supplied only for painting
- confidence: sure

## One Alt-click in Paint order can take several undos to reverse
- where: apps/guide-stoat/src/steps/09-actions/TreePanel.tsx:44 (TreePanel)
- scenario: Alt-click Work's visibility checkbox from the starting scene. LayerList reports the visibility changes together, but the panel records each changed row separately. A single Undo leaves the scene partially soloed.
- evidence: read
- severity: medium
- size: function
- cause: multi-row edit applied without a scene batch
- confidence: sure

## Locking Start leaves its color slider able to send a rejected edit

- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:163 (StoatEditor)
- scenario: Lock Start or the Boxes layer, then press an arrow key on Start's color slider. The slider sends an edit and scene.update throws through its lock guard. The slider should refuse the input while the target is effectively locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: line
- cause: slider admission ignores effective lock
- confidence: sure

## Files read

apps/guide-stoat/src/steps/09-actions/ActionButton.tsx
apps/guide-stoat/src/steps/09-actions/HistoryPanel.tsx
apps/guide-stoat/src/steps/09-actions/PageCaption.tsx
apps/guide-stoat/src/steps/09-actions/SelectionList.tsx
apps/guide-stoat/src/steps/09-actions/Stoat.css
apps/guide-stoat/src/steps/09-actions/Stoat.tsx
apps/guide-stoat/src/steps/09-actions/TreePanel.tsx
apps/guide-stoat/src/steps/09-actions/commands.ts
apps/guide-stoat/src/steps/09-actions/drawBox.ts
apps/guide-stoat/src/steps/09-actions/edits.ts
apps/guide-stoat/src/steps/09-actions/menus.ts

<!-- done: 11 findings, files read: 11 -->
