## Box names wrap instead of truncating with an ellipsis
- where: apps/guide-stoat/src/steps/26-text/Stoat.css:197 (.stoat-list-name)
- scenario: Give Start a multiword name wider than its column in the Boxes list. The name can wrap onto multiple lines because the style leaves normal whitespace wrapping enabled. The row grows instead of cutting the name short as specified by the list stylesheet.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing single-line overflow styling
- confidence: sure

## Resizing a box leaves its label in the old layout rectangle
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:74 (DRAG_OPTIONS)
- scenario: Select Start and drag its right resize handle outward. The resize writes Start's pose and holds its unwritten child in its previous world pose. The label stays centered in the original 120-unit rectangle and wraps at the old width. It should stay centered and wrap within the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/document.ts, apps/guide-stoat/src/steps/26-text/BoxInsert.tsx, apps/guide-stoat/src/steps/26-text/edits.ts
- size: design
- cause: label bounds are stored independently of the box size
- confidence: sure

## Drawing a box while inside a group puts it outside the group
- where: apps/guide-stoat/src/steps/26-text/BoxInsert.tsx:38 (BoxInsert)
- scenario: Enter the opening group and draw a box. The insert action resolves its live parent using the entered group's insertInto dep. BoxInsert ignores that dep and parents the committed node to the page, where turning or moving the group leaves the new box behind. Preview and commit should use the same parent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert omits the active insert container
- confidence: sure

## Undo can bring back unmigrated labels from an older document
- where: apps/guide-stoat/src/steps/26-text/file.ts:44 (openFromFile)
- scenario: In Chapter 25, delete every labeled box, then save with the deletions in undo history. Chapter 26 finds no legacy labels in the current snapshot, so migration leaves the paired fingerprint intact and the old history is restored. Undo can recreate a legacy label with only role and text, bypassing labelData and losing the migrated centered, padded appearance. The history should be migrated or rejected before it can restore old label data.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/label.ts
- size: design
- cause: legacy label detection examines only the current snapshot
- confidence: sure

## A long label paints beyond the box it names
- where: apps/guide-stoat/src/steps/26-text/label.ts:22 (labelData)
- scenario: Replace Start's text with enough words to wrap to six or more lines. The fixed 120 by 80 layout box wraps the text but the text painter defaults to visible overflow. Lines can paint onto the surrounding page or over another box. The label should be contained within its box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: labels leave text overflow visible
- confidence: sure

## Changing Start's palette color resets its fill opacity
- where: apps/guide-stoat/src/steps/26-text/edits.ts:105 (boxWithColor)
- scenario: Select Start and set its solid fill to 50% opacity in the Style panel. Move Start's color slider one swatch. Both the preview and commit replace the paint with a bare color and make the fill fully opaque. A hue change on this color control should preserve the solid fill's opacity, as the kit's color-only fill edit does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: solid paint is rebuilt without its opacity
- confidence: sure

## Files read

apps/guide-stoat/src/steps/26-text/BoxColorSlider.tsx
apps/guide-stoat/src/steps/26-text/BoxInsert.tsx
apps/guide-stoat/src/steps/26-text/SelectionList.tsx
apps/guide-stoat/src/steps/26-text/Stoat.css
apps/guide-stoat/src/steps/26-text/Stoat.tsx
apps/guide-stoat/src/steps/26-text/StylePanel.tsx
apps/guide-stoat/src/steps/26-text/commands.ts
apps/guide-stoat/src/steps/26-text/connect.ts
apps/guide-stoat/src/steps/26-text/document.ts
apps/guide-stoat/src/steps/26-text/drawBox.ts
apps/guide-stoat/src/steps/26-text/edits.ts
apps/guide-stoat/src/steps/26-text/file.ts
apps/guide-stoat/src/steps/26-text/fonts.ts
apps/guide-stoat/src/steps/26-text/label.ts
apps/guide-stoat/src/steps/26-text/link.ts
apps/guide-stoat/src/steps/26-text/model.ts
apps/guide-stoat/src/steps/26-text/paint.ts
apps/guide-stoat/src/steps/26-text/preset.ts

<!-- done: 6 findings, files read: 18 -->
