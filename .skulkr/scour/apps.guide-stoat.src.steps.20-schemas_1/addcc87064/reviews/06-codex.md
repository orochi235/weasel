## The dispatch log drops Escape when it closes Arrange
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:96 (DispatchLog)
- scenario: Open Arrange on the main canvas with A and press Escape. The dispatcher closes Arrange and records a handled dispatch with `skipped: 'keymap'`, but Escape matches none of Arrange's L/R/T/B bindings, so the log keeps showing the previous input. It should show that Escape was handled by the keymap.
- evidence: read
- severity: medium
- size: function
- cause: uses a binding match as the condition for logging any dispatch
- confidence: sure

## Box insertion ignores its declared label option
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:35 (BoxInsert)
- scenario: Use the declared insert kind to commit `{ kind: 'box', label: 'Review' }`. The child is labeled `Drawn` instead of `Review`. The stencil builder in chapter 27 already produces this exact shape of insert parameters, and the chapter 20 insert dep accepts the same type.
- evidence: read
- severity: low
- size: line
- cause: hard-coded label text
- confidence: sure

## Turning off box snapping also removes Alt-hover distance measurements
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:142 (StoatEditor)
- scenario: Select Start, hold Alt over another box, and observe the distance readout. Untick To other boxes and repeat. The readout disappears along with drag snapping, although the preference describes aligning dragged boxes and the measurement is a separate hover contribution.
- evidence: read
- severity: medium
- size: function
- cause: the snapping preference gates the entire spacing hints preset
- confidence: sure

## The overview overflows its panel in narrow stacked frames
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:272 (StoatEditor)
- scenario: Host Stoat in a 240 CSS pixel frame. The panels stack and their width follows the padded app content, but the overview canvas still reserves 240 pixels before panel borders or scrollbar space. The sidebar acquires sideways overflow and the whole overview is no longer visible at once. Its width and page fit should follow the available width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx, apps/guide-stoat/src/steps/20-schemas/Stoat.css
- size: function
- cause: fixed overview width in the responsive layout
- confidence: likely

## Files read

apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 4 findings, files read: 6 -->
