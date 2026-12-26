## An escaped stencil press leaves a pointer session running after palette unmount
- where: apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:115 (StencilPalette)
- scenario: Press a stencil, hit Escape while holding the pointer, then navigate away from the step before releasing. The carry has already been removed from the cleanup set and the replacement release watcher is never tracked. Its document listeners and reference to the detached row survive unmount until another qualifying pointer event or window blur, and a later release can arm click suppression on the new screen. Unmount should cancel the release watcher along with the carry.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: untracked replacement pointer session
- confidence: sure

## Stencil arrows move in the opposite visual direction in RTL
- where: apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:70 (StencilPalette)
- scenario: In a right-to-left frame, focus Note at the right of the strip and press Left toward Step. The flex row follows the inherited direction, but rowKey receives no dir and uses LTR navigation, so it moves backward through the array instead of reaching Step.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: keyboard direction defaults to LTR
- confidence: sure

## A straight drag can commit a zero-area box
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:36 (BoxInsert)
- scenario: Draw a box with a horizontal drag long enough to pass the threshold, keeping its endpoints at the same y, for example on one grid line. The insert action delegates the worth-drawing check to the dep. The custom dep inserts a zero-height box and label and records an undo entry. The release should leave the document and prior selection alone.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing area check in custom insert commit
- confidence: sure

## Editing a draw's last-operation options can reparent its box
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:40 (BoxInsert)
- scenario: Draw a box inside an entered group, leave that group, then rerun the draw by editing its label or stroke width in Last Operation. The insert action passes its original destination as ends.parent, but BoxInsert resolves the current entered group and start point again. The rerun can put the replacement under the page instead of keeping it in the original group.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: original insertion parent dropped during replay
- confidence: sure

## Auto layout checks a rotated lane against its unrotated rectangle
- where: apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:68 (autoLayout)
- scenario: Rotate the opening lane and arrange boxes near the lane's newly occupied area. worldPoseOf keeps the lane's rotation on the pose, but rectsOverlap reads only x, y, width, and height. A new box position can overlap the painted lane and pass the check, or miss the painted lane and still be refused.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: rotated pose used as an axis-aligned rectangle
- confidence: sure

## A narrow workspace clips the Last Operation controls
- where: apps/guide-stoat/src/steps/47-diagram/Stoat.css:188 (.stoat-last-operation)
- scenario: Leave the main workspace about 160 CSS pixels wide by widening the sidebar, then draw a box. LastOperationPanel has a 260-pixel inline size before padding and borders. Right anchoring places its left side outside the stage, whose overflow is clipped. The panel's title and the left parts of its parameter fields are inaccessible within the canvas area. The panel should fit the available stage width.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: fixed-width overlay in a narrower clipped stage
- confidence: sure

## Changing Start's swatch erases its fill opacity
- where: apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx:35 (BoxColorSlider)
- scenario: Set Start's solid fill to half opacity in the Style panel, then choose a different hue with Start's color slider. Both preview and commit call boxWithColor, which builds a new solid paint with just the color. The color change also makes the box opaque, whereas a palette hue with no alpha should preserve the fill's existing opacity, as the kit's color-only fill edit does.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/47-diagram/edits.ts
- size: line
- cause: replacing paint instead of recoloring it
- confidence: sure

## A route-only Auto layout reports that the page was already laid out
- where: apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:80 (autoLayout)
- scenario: Connect two boxes that are already in the layout's positions using body endpoints, so the connector has no named ports. Auto layout can assign its facing ports and write an undo entry without moving any box. applyLayout returns only the moved node count and Stoat reports “The page is already laid out” even though the command just changed the document.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/47-diagram/commands.ts
- size: function
- cause: route writes omitted from the command result
- confidence: sure


## Files read

apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx
apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx
apps/guide-stoat/src/steps/47-diagram/Inspector.tsx
apps/guide-stoat/src/steps/47-diagram/Panels.tsx
apps/guide-stoat/src/steps/47-diagram/SelectionList.tsx
apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx
apps/guide-stoat/src/steps/47-diagram/Stoat.css
apps/guide-stoat/src/steps/47-diagram/Stoat.tsx
apps/guide-stoat/src/steps/47-diagram/StylePanel.tsx
apps/guide-stoat/src/steps/47-diagram/autoLayout.ts
apps/guide-stoat/src/steps/47-diagram/chart.ts
apps/guide-stoat/src/steps/47-diagram/clipboard.ts

<!-- done: 8 findings, files read: 12 -->
