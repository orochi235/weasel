## Inserting a stroke anchor loses the interpolated width when the base width is implicit
- where: packages/core/src/domains/paths/anchorData.ts:54 (carryWidths)
- scenario: Split a segment halfway between a vertex whose width is unset and one whose width is 5 on a stroke with no width field. The renderer resolves the unset endpoint to 1, so the inserted width should be 3. The remapper uses NaN for the missing base width and leaves the new entry unset, so it renders at width 1.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing default width
- confidence: sure

## A custom anchor stroke color does not supply the documented selected fill default
- where: packages/core/src/domains/paths/anchorMarkers.ts:55 (pathOverlayStyleOf)
- scenario: Pass an overlay style with anchorStroke set to red and leave anchorFillSelected out. Selected markers get the theme's anchor fill color instead of red, contrary to the selected fill option's documented default.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: dependent default computed before overrides
- confidence: sure

## A removed path-edit extension leaves its selected mark active
- where: packages/core/src/domains/paths/pathEditState.ts:154 (setExtensions)
- scenario: Select a constraint mark while editing a path, then remove the constraint preset while keeping the path open. The overlay can no longer draw the mark, but the edit dep still exposes it as selected and the Delete action takes the selected-mark branch. Reinstalling the preset also revives the old selection. Removing the owner should clear its mark selection.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: selected mark survives removal of its owner
- confidence: sure

## Shown path reads ignore the data portion of scene overrides
- where: packages/core/src/domains/paths/nodeFrame.ts:94 (shownNodeOf)
- scenario: A rect-posed path node has a scene override that replaces its data.path while leaving its pose fixed. Painting reads the override through nodeAsShown, but the path-edit dep's getOutlinePath resolves shownNodeOf using the committed path. Outline-based interactions therefore inspect the old contour while the replacement is visible.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: shown read resolves pose overrides only
- confidence: sure

## Extension mark callbacks miss the screen scale promised by their target contract
- where: packages/core/src/domains/paths/pathEditExtension.ts:39 (PathEditTarget.scale)
- scenario: A preset uses target.scale to suppress a mark when its gap to an anchor falls below a screen-pixel threshold. On a zoomed canvas, the marks callback receives a view and markAt receives a projection, but neither call supplies the promised scale field. The preset's fallback scale is used at every zoom.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/pathEditingOverlayLayer.ts, packages/path-tools/src/pathEdit/pathEditMarks.ts
- size: line
- cause: callback targets omit the available view scale
- confidence: sure

## Files read

packages/core/src/domains/paths/anchorData.ts
packages/core/src/domains/paths/anchorMarkers.ts
packages/core/src/domains/paths/anchorSelectionOp.ts
packages/core/src/domains/paths/anchorUnder.ts
packages/core/src/domains/paths/editablePath.ts
packages/core/src/domains/paths/index.ts
packages/core/src/domains/paths/nodeFrame.ts
packages/core/src/domains/paths/originProjection.ts
packages/core/src/domains/paths/pathEditExtension.ts
packages/core/src/domains/paths/pathEditState.ts

<!-- done: 5 findings, files read: 10 -->
