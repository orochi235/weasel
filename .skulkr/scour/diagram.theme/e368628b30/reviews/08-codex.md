## A theme change while a connector is locked strands its old markers and trim

- where: packages/diagram/src/theme/themeWrites.ts:213 (reEnded)
- scenario: Build an ordinary connector in Paper with its default end arrow, lock it, and apply a custom theme with `markerEnd: null`. Unlock it and reapply that theme. The document already names the headless theme, so the connector's stale arrow differs from the recorded previous theme and is preserved as if it were an author override. The unchanged connector should catch up to the current theme on reapply. The same sequence strands theme-owned trim.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: design
- cause: the marker and trim baseline advances globally even when a connector write is skipped
- confidence: sure

## Theme and manual size edits change the spacing ratio of tracked text

- where: packages/diagram/src/theme/themeWrites.ts:177 (paintText), packages/diagram/src/theme/applyTheme.ts:269 (setDiagramFontSize)
- scenario: Build a 12 px body label with `tracking: 0.1` using the supported row style. Apply a 24 px theme or set its size to 24 px by hand. The rendered text keeps 1.2 world units of letter spacing, equivalent to tracking 0.05, while building that row directly at 24 px gives 2.4. Body relayout reconstructs tracking from the changed size and unchanged spacing, so it also loses the original ratio.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resizing updates fontSize alone even though letterSpacing is stored in world units
- confidence: sure

## Choosing a color role overwrites the current font family

- where: packages/diagram/src/theme/applyTheme.ts:144 (setDiagramStyle)
- scenario: Build a node via `diagramScene` with its documented `font` option set to monospace and leave the scene theme at the default Night. Set the node's role to Accent. Its rows change to sans-serif and the body can be relaid out, although the role edit was only meant to recolor the shape. The same path changes label families on connectors.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: function
- cause: the role-only operation uses the full-theme text writer, which always assigns a font family
- confidence: sure

## Theme application skips the themed outlines of empty slot frames

- where: packages/diagram/src/theme/themeWrites.ts:293 (themeWrites)
- scenario: Build a Paper node with a named empty slot row, such as `{ kind: 'slot', id: 'preview', height: 40 }`. Its frame is built in the node role's stroke color by `slotData`. Apply Blueprint. The node changes stroke color while the frame retains Paper's dark stroke. Building the same node directly in Blueprint gives both strokes the Blueprint color.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the mark exclusion also skips slot frames whose stroke comes from the body
- confidence: sure

## A port label can prevent a hand-set shape text color from surviving export

- where: packages/diagram/src/theme/applyTheme.ts:231 (setDiagramColor)
- scenario: Build a header-only node with `portLabels: { e: 'out' }` and set its text color by hand. The port label is recolored, and its presence prevents the setter from storing `textColor` on the body. The diagram-formats scene reader only consults body rows and the stored `textColor`, so an export loses the chosen color. Building the same node with `colors.text` stores it on the body and exports it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the setter tests whether any label was reached instead of whether a body row records the color
- confidence: sure

## Reapplying a theme turns effect lanes into ordinary default-role boxes

- where: packages/diagram/src/theme/themeWrites.ts:86 (boxLook)
- scenario: Build an effect pipeline with the documented `lanes` look and Pastel. Its lane boxes are ordinary body nodes painted from successive `theme.lane.bodies` entries by the look's `nodeStyle`. Apply Pastel to that scene. The lane fills and outline styles switch to the default shape role, losing their alternating colors even though the theme stayed the same.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts
- size: design
- cause: the effect look's lane style provenance is discarded when building scene nodes
- confidence: sure

## Enlarging text in a body with a slot leaves its text rows at their old dimensions

- where: packages/diagram/src/theme/applyTheme.ts:84 (writeAll), packages/diagram/src/theme/applyTheme.ts:269 (setDiagramFontSize)
- scenario: Build a body with a 12 px title row, a slot row, and a caption row. Set its font size to 32 px. The title and caption receive the larger font, but the body and child poses keep the dimensions computed for 12 px. The same result occurs for a custom theme that increases the font by 20 px. The edit needs to resize those rows and the body to fit the new text or withhold the size change when it cannot do so.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts
- size: design
- cause: the write path permits face changes for fixed bodies that the relayout path skips
- confidence: sure

## A text color edit marks locked rows as author-colored even when it skips them

- where: packages/diagram/src/theme/applyTheme.ts:232 (setDiagramColor)
- scenario: Build a shape with two regular text rows, lock the first row, and set the shape's text color to red. The second row becomes red and the shape marks all its text as author-colored. Unlock the first row and apply a different theme. Its original color is preserved even though that row never received a hand color, and `diagramColorOf` still reports the first row's original color for the shape. The skipped row should remain theme-owned or receive the recorded hand color after unlocking.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: color ownership is recorded on the whole shape before individually locked rows are skipped
- confidence: sure

## Files read

packages/diagram/src/theme/applyTheme.ts
packages/diagram/src/theme/fromTokens.ts
packages/diagram/src/theme/markerCheck.ts
packages/diagram/src/theme/resolve.ts
packages/diagram/src/theme/styleField.ts
packages/diagram/src/theme/themeEdit.ts
packages/diagram/src/theme/themeFile.ts
packages/diagram/src/theme/themeFixture.ts
packages/diagram/src/theme/themeWrites.ts
packages/diagram/src/theme/themes.ts
packages/diagram/src/theme/types.ts

<!-- done: 8 findings, files read: 11 -->
