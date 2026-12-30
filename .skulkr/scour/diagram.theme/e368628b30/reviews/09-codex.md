## Unlocking a connector after a theme change can strand its old markers and trim
- where: packages/diagram/src/theme/themeWrites.ts:212 (reEnded)
- scenario: Draw a connector with Paper's default arrow, lock it, and apply a custom theme with no end marker. Unlock it and reapply that custom theme. Its old arrow stays because the scene already names the custom theme and the current arrow differs from that theme's absent marker. The connector should catch up on the second apply while continuing to preserve explicitly authored markers.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: design
- cause: marker ownership inferred from the scene's previous theme after the connector skipped that theme
- confidence: sure

## A malformed theme can make the diagnostic itself throw
- where: packages/diagram/src/theme/themeFile.ts:32 (checker)
- scenario: Call the exported diagramThemeErrors or diagramThemeFrom with a theme-shaped JavaScript value whose font size is a bigint. The invalid size reaches JSON.stringify, which throws instead of returning validation errors or letting diagramThemeFrom return its fallback. A circular object supplied as an invalid field has the same failure.
- evidence: read
- severity: low
- fix:
- size: line
- cause: error formatting assumes arbitrary unknown values can be serialized as JSON
- confidence: sure

## Retheming cluster headings leaves their measured boxes and spacing at the old size
- where: packages/diagram/src/theme/applyTheme.ts:84 (writeAll)
- scenario: Build a cluster with a title and two heading rows and apply a theme changing the font from 12px to 24px. The heading text grows, but its original measured width, height and anchor offsets stay, as do the cluster's heading inset and minimum width. The rows can overlap each other and the members. Building the same cluster directly in the larger theme allocates room for all three lines.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataClusters.ts, packages/diagram/src/clusterBox.ts
- size: design
- cause: the theme reflow dispatch has no cluster heading path
- confidence: sure

## Changing the font of a body with slots or ports leaves its text in the old row geometry
- where: packages/diagram/src/theme/applyTheme.ts:84 (writeAll)
- scenario: Build a body with a label, a slot and a second label. Use Set text size to change the labels from 12px to 36px, or apply a theme with the same increase. The text styles change, but the body carries a fixed layout record and relayoutBodies only processes body records. The labels retain their original row boxes and may overlap the slot or adjacent rows.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts
- size: design
- cause: font edits admit fixed-layout bodies without a matching reflow
- confidence: sure

## Editing locked text can permanently claim a color or font size that was never written
- where: packages/diagram/src/theme/applyTheme.ts:232 (setDiagramColor)
- scenario: Lock a connector's only label, leaving the connector unlocked, then call setDiagramColor for its text or setDiagramFontSize for the connector. The label keeps its old value while the connector records the field in ownStyle or ownFont. Unlock the label and apply a theme with a different text color and size. The old label value is now treated as an authored override even though the edit never wrote it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ownership recorded on the connector before testing whether each affected label can be written
- confidence: sure

## Theme application accepts a type-correct theme whose default role is missing
- where: packages/diagram/src/theme/applyTheme.ts:106 (applyDiagramTheme)
- scenario: A caller builds a custom theme by replacing Paper's role map with a new named role and accidentally keeps defaultRole as 'default'. This satisfies DiagramTheme. Applying it to an ordinary unstyled body proceeds into themeWrites, where outline or fill lookup dereferences undefined. Applying the same value to an empty scene instead saves an invalid theme and the next diagramThemeOf returns the fallback. The invalid value should be handled consistently before changing the scene.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/types.ts
- size: function
- cause: typed theme application bypasses the theme validator
- confidence: sure

## Font size changes leave authored letter spacing at its old pixel value
- where: packages/diagram/src/theme/themeWrites.ts:177 (paintText)
- scenario: Build a label row with tracking 0.1 under a 12px theme and apply a 24px theme. The row keeps 1.2px of letter spacing while its font doubles. Building the same row directly under the new theme gives 2.4px. Set text size has the same discrepancy because it also replaces only fontSize.
- evidence: read
- severity: low
- fix: packages/diagram/src/theme/applyTheme.ts, packages/diagram/src/rowStyle.ts
- size: function
- cause: row tracking is relative at construction and absolute in subsequent size edits
- confidence: sure

## Role changes leave empty slot frames in the old role's stroke color
- where: packages/diagram/src/theme/themeWrites.ts:293 (themeWrites)
- scenario: Build a shape in the default role with a named slot that has no image, then switch the shape to Accent or apply a theme with a different default stroke. The body outline changes but the slot frame keeps its old color. Building the same shape with the new look paints its empty slot frame in that look's stroke color.
- evidence: read
- severity: low
- fix: packages/diagram/src/fromData.ts
- size: function
- cause: a generated slot frame shares the mark tag that the theme walk skips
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
