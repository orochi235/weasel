## Unlocking a connector cannot recover a theme marker change skipped under lock
- where: packages/diagram/src/theme/themeWrites.ts:212 (reEnded)
- scenario: Start with Paper and a connector using its default arrow. Lock the connector, then apply a theme with markerEnd set to null. Unlock it and apply that theme again. The document already names the new theme, so the stored arrow differs from the supposed old marker and is preserved as if authored. Reapplying should catch the connector up on the skipped theme change.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: design
- cause: document-wide marker baseline advances past locked connectors
- confidence: sure

## A text color edit under a label lock makes the skipped color look authored
- where: packages/diagram/src/theme/applyTheme.ts:227 (setDiagramColor)
- scenario: Lock the sole label of an unlocked connector and set the connector's text color. The label is skipped but the connector gets ownStyle text. After unlocking, applying another theme still leaves the label in its original theme color because the skipped edit claimed ownership. An edit that reaches no editable label should leave its color theme-owned.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: function
- cause: records color ownership before checking the target lock
- confidence: sure

## A size edit under a label lock freezes the old theme size
- where: packages/diagram/src/theme/applyTheme.ts:263 (setDiagramFontSize)
- scenario: Lock the sole label of an unlocked connector, set its font size through the connector, then unlock the label and apply a larger theme. The edit skipped the label but added ownFont size to the connector, so the label retains the old theme size. A skipped edit should leave the label eligible for resizing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: records font ownership for a skipped write
- confidence: sure

## Retheming enlarges cluster heading text without reserving room for it
- where: packages/diagram/src/theme/applyTheme.ts:79 (writeAll)
- scenario: Build a cluster with a long title and two heading rows, then apply a theme that doubles the font size. The heading fonts grow, but their original text boxes and vertical anchor offsets survive, and the cluster retains its original heading inset and minimum width. The larger lines can overlap each other and the members. Building directly under the larger theme measures and stacks the headings at their larger size.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataClusters.ts
- size: design
- cause: cluster headings have no layout pass after a face change
- confidence: sure

## Resizing tracked rows changes their authored tracking ratio
- where: packages/diagram/src/theme/themeWrites.ts:177 (paintText), packages/diagram/src/theme/applyTheme.ts:268 (setDiagramFontSize)
- scenario: Build a header with tracking 0.1 at 12px, then apply a 24px theme or set the text size to 24px. The stored spacing stays at 1.2px, which is now 0.05 em. The authored tracking is an em fraction, and building the same row at 24px gives 2.4px spacing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: font resize preserves absolute spacing derived from the old size
- confidence: sure

## Retheming overwrites an explicit row font family
- where: packages/diagram/src/theme/themeWrites.ts:177 (paintText)
- scenario: Build a diagram under Paper with a row whose style names monospace, then apply Paper or a copy whose only edit is the page color. The row changes to Paper's sans-serif even though the row's family is explicit. A fresh diagram under the same theme still uses monospace for the row.
- evidence: read
- severity: medium
- fix: packages/diagram/src/fromData.ts, packages/diagram/src/stencil.ts
- size: design
- cause: text data lacks an authored family marker
- confidence: sure

## The theme editor accepts lane fills that no lane draws
- where: packages/diagram/src/theme/themeEdit.ts:20 (ThemePath)
- scenario: Change Lane 1 fill in the Chart Theme panel. The editor accepts and saves the color under lane.bodies[0].fill, but the corresponding lane has no fill on either construction or theme application. The control should change the painted lane or be absent for a field lanes cannot display.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/types.ts, packages/diagram/src/theme/themeFile.ts, apps/chart/src/theme/ThemePanel.tsx, apps/chart/src/theme/themeFields.tsx
- size: design
- cause: lane bodies expose the same editable color fields as filled boxes
- confidence: sure

## Theme imports accept a marker opacity that produces invalid paint alpha
- where: packages/diagram/src/theme/markerCheck.ts:23 (isMarkerPaint)
- scenario: Import a theme containing a custom marker with a valid triangle path and a solid fill of {"color":"#123456","opacity":"opaque"}. The marker check only checks its color and accepts the file as a DiagramTheme with numeric opacity. The renderer multiplies by the string, yielding NaN alpha. The theme parser should report the invalid marker paint.
- evidence: read
- severity: low
- fix: packages/paint/src/isPaint.ts
- size: function
- cause: marker paint validation ignores opacity
- confidence: sure

## Retheming leaves default drawn mark strokes in the old role color
- where: packages/diagram/src/theme/themeWrites.ts:293 (themeWrites)
- scenario: Build a node with a path mark specified by d alone, or an empty slot with an id. The mark or slot frame starts with the node role's stroke. Applying another theme updates the box but skips the mark, leaving the previous stroke color. A fresh build under the new theme takes the new role color.
- evidence: read
- severity: medium
- fix: packages/diagram/src/marks.ts, packages/diagram/src/fromData.ts
- size: design
- cause: theme traversal skips every drawn mark regardless of color ownership
- confidence: sure

## Retheming overwrites an explicitly colored text mark
- where: packages/diagram/src/theme/themeWrites.ts:307 (themeWrites)
- scenario: Build a node with a text mark whose own color is red, then apply Paper. The mark depends on the node and falls into ordinary row styling, so it switches to the node role's text color. Building that node directly under Paper keeps the explicit red.
- evidence: read
- severity: medium
- fix: packages/diagram/src/marks.ts
- size: design
- cause: text mark color is treated as owner-controlled row color
- confidence: sure

## Labels added later do not inherit the connector's authored text style
- where: packages/diagram/src/theme/applyTheme.ts:229 (setDiagramColor), packages/diagram/src/theme/applyTheme.ts:264 (setDiagramFontSize)
- scenario: Build a connector with an end label and no middle label. Set its text color and size, then double-click the middle of its path to add a label. The existing label keeps the edits while the new label takes theme defaults. Applying another theme still leaves the mismatch because the connector owns the edited fields for both labels.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeLabel.ts, packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: override values live on existing labels while ownership lives on the connector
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

<!-- done: 11 findings, files read: 11 -->
