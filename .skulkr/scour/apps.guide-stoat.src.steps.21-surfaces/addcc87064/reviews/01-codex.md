## Resizing through the Overview bypasses the main canvas’s minimum size
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:292 (StoatEditor)
- scenario: Select Start and drag its resize handle inward in Overview. The shared box can shrink below 60 by 40 even though the same resize in the main canvas clamps it.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: Overview omits the shared resize behavior
- confidence: sure

## Start’s slider offers a usable control after Start is deleted
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:231 (StoatEditor)
- scenario: Delete Start and then drag its color slider. The slider still advertises blue and accepts input, but every write returns without changing the scene. The unavailable control should be disabled or removed.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: missing node and off-palette color share the same fallback
- confidence: sure

## Recolor makes the slider announce a fill that Start does not have
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:234 (StoatEditor)
- scenario: Choose Recolor in the initial scene. Start receives Done’s gradient, but its color slider reports the first solid blue swatch as its current value. The control should represent an off-palette fill instead of reporting blue.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: off-palette index is coerced to the first swatch
- confidence: sure

## Add box stays enabled on a locked Boxes layer
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:174 (StoatEditor)
- scenario: Lock the Boxes layer in Paint order with an empty slot, then press B or click Add box. The action allows the invocation, but addBox calls scene.add on the locked layer and the scene guard throws.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/edits.ts
- size: function
- cause: enablement checks only row occupancy
- confidence: sure

## Start’s color slider attempts a write through the scene lock
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:235 (StoatEditor)
- scenario: Lock Start in Paint order and move its color slider. The slider remains interactive and setBoxColor calls scene.update, which throws for the locked box. The control should refuse the edit before invoking the mutator.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/edits.ts
- size: function
- cause: slider and write helper omit the effective lock check
- confidence: sure

## Canceling a color drag can replace Start’s original gradient
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:235 (StoatEditor)
- scenario: Recolor the initial scene so Start has a gradient, move its color slider, then cancel the drag. Slider rollback sends the initial thumb at zero through onInput, turning Start solid blue. Cancel should restore the actual gradient.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live document writes reconstruct the prior fill from a lossy thumb value
- confidence: sure

## Connection snapping targets hidden boxes
- where: apps/guide-stoat/src/steps/21-surfaces/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Done in Paint order and drag a connection from Start near Done’s former center. The overlay can snap to the invisible box and show its center mark, but releasing there cannot pick Done. A hidden box should offer no target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: render-order traversal and drawn bounds do not filter effective visibility
- confidence: sure

## Recolor attempts to repaint locked boxes
- where: apps/guide-stoat/src/steps/21-surfaces/edits.ts:49 (recolor)
- scenario: Lock the opening group and choose Edit → Recolor. Its locked children Work and Done still contribute setData writes. The default commit adapter routes these through scene.update, which refuses the locked nodes, so the command cannot complete.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/commands.ts
- size: function
- cause: recolor builds its batch without checking effective locks
- confidence: sure

## Rounded boxes can be picked in their unpainted corners
- where: apps/guide-stoat/src/steps/21-surfaces/drawBox.ts:55 (BOX_PAINTER)
- scenario: Zoom in and click inside Start’s rectangular pose near a corner, outside the rounded fill and stroke and clear of the screen-space pick tolerance. The box is picked on its rectangular fallback, where the click should pass through its transparent corner.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded paint path has no matching pick silhouette
- confidence: sure

## A modified click on a connection handle is claimed and then dropped
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:107 (connectContribution)
- scenario: Hold Shift or Ctrl and press and release a visible connection handle without moving. The exclusive affordance claims the pointer, but the unmodified-only grab binding cannot absorb the click. The claimed input is dropped and triggers the development warning the grab action is meant to prevent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click binding omits modifiers accepted by the handle’s drag binding
- confidence: sure

## Files read

apps/guide-stoat/src/steps/21-surfaces/ActionButton.tsx
apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx
apps/guide-stoat/src/steps/21-surfaces/DispatchLog.tsx
apps/guide-stoat/src/steps/21-surfaces/GridField.tsx
apps/guide-stoat/src/steps/21-surfaces/HistoryPanel.tsx
apps/guide-stoat/src/steps/21-surfaces/PageCaption.tsx
apps/guide-stoat/src/steps/21-surfaces/Preferences.tsx
apps/guide-stoat/src/steps/21-surfaces/SelectionList.tsx
apps/guide-stoat/src/steps/21-surfaces/Stoat.css
apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx
apps/guide-stoat/src/steps/21-surfaces/TreePanel.tsx
apps/guide-stoat/src/steps/21-surfaces/arrange.ts
apps/guide-stoat/src/steps/21-surfaces/centers.ts
apps/guide-stoat/src/steps/21-surfaces/commands.ts
apps/guide-stoat/src/steps/21-surfaces/connect.ts
apps/guide-stoat/src/steps/21-surfaces/drawBox.ts
apps/guide-stoat/src/steps/21-surfaces/edits.ts
apps/guide-stoat/src/steps/21-surfaces/file.ts
apps/guide-stoat/src/steps/21-surfaces/handle.ts
apps/guide-stoat/src/steps/21-surfaces/menus.ts
apps/guide-stoat/src/steps/21-surfaces/paint.ts
apps/guide-stoat/src/steps/21-surfaces/prefs.ts
apps/guide-stoat/src/steps/21-surfaces/preset.ts
apps/guide-stoat/src/steps/21-surfaces/properties.ts
apps/guide-stoat/src/steps/21-surfaces/rulers.ts
apps/guide-stoat/src/steps/21-surfaces/tools.ts

<!-- done: 10 findings, files read: 26 -->
