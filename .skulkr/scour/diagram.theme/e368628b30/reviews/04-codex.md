## A theme switch can remove an explicitly chosen connector arrowhead
- where: packages/diagram/src/theme/themeWrites.ts:191 (reEnded)
- scenario: Build under Paper using diagramScene's edgeStyle callback with markerEnd set explicitly to 'arrow'. Apply a custom theme with markerEnd: null. The connector loses its explicit arrow because it happens to equal Paper's default. Explicit connector ends should survive theme changes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataEdges.ts, packages/diagram/src/types.ts
- size: design
- cause: marker ownership inferred from equality
- confidence: sure

## Off-page tags keep their old box when a theme changes their text size
- where: packages/diagram/src/theme/themeWrites.ts:267 (themeWrites)
- scenario: Build a two-page diagram with an off-page tag at the default 10px label size, then apply a theme with a 20px label base size. The text grows to 18px while the tag keeps its original measured width and height. Fresh construction with the destination theme sizes the tag to the new text plus padding, and stub placement uses the old dimensions after a switch.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts, packages/diagram/src/offPage/tag.ts
- size: function
- cause: tag restyling omits pose sizing
- confidence: sure

## An unlocked body can retain a stale font size after a theme switch
- where: packages/diagram/src/theme/applyTheme.ts:57 (writeAll)
- scenario: Lock a body in a diagram with a 12px base font, apply an 18px theme, unlock the body, and reapply that theme. The first apply skips the locked text but saves the 18px theme document-wide. The second sees a zero size step and leaves the now-unlocked body at 12px. The body's size should catch up once it can be restyled.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: global font baseline advances past skipped nodes
- confidence: sure

## Retheming a lane ignores its named role
- where: packages/diagram/src/theme/themeWrites.ts:80 (boxLook)
- scenario: Build a pool from DiagramData with a lane styled 'accent', then reapply the same Paper theme. Construction resolves the lane's accent role before its position-based body style. Retheming replaces the accent stroke and title styling with the lane body's styling even though the named role still exists.
- evidence: read
- severity: medium
- size: line
- cause: lane role lookup bypassed
- confidence: sure

## Editing a connector label throws if an unrelated follower has null data
- where: packages/diagram/src/theme/applyTheme.ts:134 (textNodesOf)
- scenario: In a mixed scene, add an ordinary mark with data: null and dependsOn: [connectorId], then call setDiagramFontSize on the connector. The label lookup dereferences diagram on the null data and throws instead of ignoring the mark. Reading the connector's font size and editing its text color hit the same lookup.
- evidence: read
- severity: medium
- size: line
- cause: unchecked follower data
- confidence: sure

## Connector label font changes leave its placement box at the old size
- where: packages/diagram/src/theme/applyTheme.ts:59 (writeAll)
- scenario: Set the font size of an end-labeled connector from 10 to 24. The label's data changes, but its measured pose dimensions stay at 10px. Label pose derivation uses those stale dimensions when placing the text against the connector, so the enlarged label lacks the space accounted for by a freshly built 24px label. Theme face changes follow the same write path.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeLabel.ts
- size: function
- cause: face changes only trigger body relayout
- confidence: sure

## Theme import accepts malformed marker sizes
- where: packages/diagram/src/theme/themeFile.ts:24 (isMarker)
- scenario: Import a theme JSON with edge.markerEnd set to {"key":"arrow","size":"12px"}, a plausible CSS-style value. It passes validation and returns a DiagramTheme, although MarkerRef requires a ScreenLength and the drawing path receives the raw string as a size.
- evidence: read
- severity: low
- size: function
- cause: marker object validation checks only key
- confidence: sure

## A theme switch changes the size of fixed-size region titles
- where: packages/diagram/src/theme/themeWrites.ts:281 (themeWrites)
- scenario: Build a titled container under a 12px base theme and switch to a theme with a 16px base. The title grows from 13px to 17px, while a container built directly under the 16px theme has a 13px title in the same header geometry. Existing and newly added regions show different title sizes under one theme.
- evidence: read
- severity: medium
- size: function
- cause: body row size delta applied to region titles
- confidence: sure

## Files read

packages/diagram/src/theme/applyTheme.ts
packages/diagram/src/theme/fromTokens.ts
packages/diagram/src/theme/resolve.ts
packages/diagram/src/theme/styleField.ts
packages/diagram/src/theme/themeEdit.ts
packages/diagram/src/theme/themeFile.ts
packages/diagram/src/theme/themeFixture.ts
packages/diagram/src/theme/themeWrites.ts
packages/diagram/src/theme/themes.ts
packages/diagram/src/theme/types.ts

<!-- done: 8 findings, files read: 10 -->
