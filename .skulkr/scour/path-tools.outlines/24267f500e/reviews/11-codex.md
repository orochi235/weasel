## Knead can convert text without moving any of its outlines
- where: packages/path-tools/src/knead/knead.ts:114 (strokeFrom)
- scenario: With the default 40 px brush, move from 60 px outside the text's drawn bounds to 20 px outside and release. The destination meets the bounds, so the dab converts the text, but the deformation uses the starting point and cannot reach any glyph. Releasing there commits an irreversible-in-place loss of text editability with no deformation. A dab that moves no outline should leave the text editable, as the code's no-op comment specifies.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conversion uses destination bounds while deformation uses the starting brush center
- confidence: sure

## Duplicate explicit outline targets insert multiple replacements for one node
- where: packages/path-tools/src/outlines/replaceWithPaths.ts:25 (replaceWithPaths)
- scenario: Pass [id, id] to applyCreateOutlines or applyOutlineStroke for a convertible node. Both entries resolve the same source slot and each mints a distinct replacement before dispatch. The batch deletes the same source twice and inserts both sets, while the replacement map records only the last set. One source should be replaced once.
- evidence: read
- severity: low
- fix:
- size: line
- cause: duplicate target ids survive batch planning
- confidence: sure

## Releasing a compound parent can strand a selected child's replacement
- where: packages/path-tools/src/pathCommands/releaseCompound.ts:111 (releaseCompoundAction)
- scenario: Supply a compound mark and its compound child as operands, with the parent processed first. The parent's plan lifts the original child, then its own pieces are inserted. The child's preplanned copies still name the deleted parent, because pathCopy takes parent from the captured node. In the opposite order, the parent's lift ops still name the original child that the first replacement removed. Both selected compounds should release with live parents for every piece.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: nested replacements use independent pre-edit snapshots
- confidence: sure

## Cut at Crossings deletes children attached to the cut paths
- where: packages/path-tools/src/pathCommands/cutJoin.ts:64 (snipAtCrossingsAction)
- scenario: Cut two crossing paths, one of which has a child mark. The delete removes the source and cascades to its child. The fresh path copies have no children. The command is supposed to split the selected paths and preserve unrelated artwork, as Release Compound does by lifting children.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source deletion cascades without moving children out
- confidence: sure

## Cut pieces can inherit widths from a different branch of a self-crossing path
- where: packages/path-tools/src/pathCommands/pieceOrigins.ts:46 (nearestOnOneSubpath)
- scenario: Cut a self-crossing variable-width polyline with another path that passes through its crossing. A piece ending on the later branch at the crossing gets its origin from the earlier branch because nearestOnPath breaks the zero-distance tie by command order even after the correct subpath is chosen. Different widths or colors on those branches therefore appear at the wrong cut end.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathCommands/cutJoin.ts, packages/geom/src/booleans/snipAtCrossings.ts
- size: design
- cause: projection from position discards segment provenance
- confidence: sure

## Join can discard the second path's variable widths when the first has no stroke record
- where: packages/path-tools/src/pathCommands/joinAnchorData.ts:84 (joinedAnchorData)
- scenario: Join an open path with absent stroke to an open variable-width stroked path, selecting the unstroked path first. The joined width array is computed, but the keep-side stroke gate drops it. The documented JoinPlan per-anchor data includes both paths' widths, yet the second path's entire width channel disappears.
- evidence: read
- severity: low
- fix:
- size: design
- cause: joined channels are gated on first-path stroke storage
- confidence: sure

## Expand to Paths can delete a live effect that currently draws nothing
- where: packages/path-tools/src/pathEffects/actions.ts:286 (expandOps)
- scenario: Create a Roughen effect on a mark without a derivable outline, or set Repeat Along Path's Count to the supported value zero, then expand it. Expanded copies are empty, but the action still deletes the effect and can delete hidden sources it owned. There is no replacement geometry, and the formerly live result cannot be restored by changing its settings afterward.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deletion is unconditional when derivation has no parts
- confidence: sure

## Expanding one effect can remove another unselected effect
- where: packages/path-tools/src/pathEffects/actions.ts:287 (expandOps)
- scenario: Create a roughened path, then make a second live effect that uses it as a source. Select only the first effect and expand it. The source delete cascades to the second effect, and only the explicit selection is expanded. The unselected effect should survive the operation or expansion should be unavailable when it cannot be preserved.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: expansion accounts for cascaded deletions only among selected effects
- confidence: sure

## Release Compound misaligns anchor data after an implicit opening segment
- where: packages/path-tools/src/pathCommands/releaseCompound.ts:29 (subpathOrigins)
- scenario: Release a styled path beginning with a drawing command that implicitly opens its first subpath, followed by an explicit move and another contour. splitSubpaths prepends a move to the first piece. The commands > 0 guard means the origin counter treats that synthetic point and command as source entries. Widths and colors are shifted on the first contour and the second contour starts from the wrong stream position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic moves are only recognized after the first piece
- confidence: sure

## Outline retry can convert nodes newly locked during font loading
- where: packages/path-tools/src/outlines/createOutlinesAction.tsx:35 (withOutlines)
- scenario: Invoke Create Outlines on text whose font is still loading, then lock that text before the load settles. The action retries any surviving id without revalidating editability. A scene that enforces locking refuses the batch, even if other originally targeted text remains editable. The retry should revalidate the targets before planning a replacement.
- evidence: read
- severity: low
- fix: packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
- size: function
- cause: retry filters only for existence
- confidence: likely

## Files read

packages/path-tools/src/knead/knead.ts
packages/path-tools/src/knead/kneadTargets.ts
packages/path-tools/src/knead/useKneadTool.ts
packages/path-tools/src/outlines/createOutlines.ts
packages/path-tools/src/outlines/createOutlinesAction.tsx
packages/path-tools/src/outlines/outlineStroke.ts
packages/path-tools/src/outlines/outlineStrokeAction.tsx
packages/path-tools/src/outlines/replaceWithPaths.ts
packages/path-tools/src/outlines/sceneOutlinesAdapter.ts
packages/path-tools/src/outlines/useCreateOutlinesAdapter.ts
packages/path-tools/src/overlays/showOverlay.ts
packages/path-tools/src/pathCommands/cutJoin.ts
packages/path-tools/src/pathCommands/joinAnchorData.ts
packages/path-tools/src/pathCommands/livePathEdit.ts
packages/path-tools/src/pathCommands/pieceOrigins.ts
packages/path-tools/src/pathCommands/releaseCompound.ts
packages/path-tools/src/pathCommands/simplifyOffset.ts
packages/path-tools/src/pathCommands/turnedOrigins.ts
packages/path-tools/src/pathEffects/actions.ts
packages/path-tools/src/pathEffects/effectForms.ts
packages/path-tools/src/pathEffects/hiding.ts
packages/path-tools/src/pathEffects/params.ts

<!-- done: 10 findings, files read: 22 -->
