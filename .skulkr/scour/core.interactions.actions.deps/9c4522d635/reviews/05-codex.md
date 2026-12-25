## Moving a container across pages can strand a follower on the wrong page
- where: packages/core/src/interactions/actions/admitsChild.ts:29 (followerPages)
- scenario: Group a connector and both of its targets on page A, then move one target out to another group on A. Move the original group to page B. Admission examines only the group itself, so it accepts the drop even though the carried connector now follows targets on two pages and belongs in the page run. The follower rehoming walk skips the landed group's subtree.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pagePlacement.ts
- size: design
- cause: admission checks direct movers while rehoming skips their descendants
- confidence: sure

## A degenerate closing curve exposes a phantom control handle
- where: packages/core/src/interactions/actions/edit-anchors/geometry.ts:98 (foldClosingCurve)
- scenario: Edit a closed path with a cubic closing segment whose start, end, and two controls all coincide with the opening point, as in `M0 0 L20 0 L0 0 C0 0 0 0 0 0 Z`. The anchor enumerator attaches an incoming control to the opening anchor and keeps an outgoing control on the last distinct anchor record. The geom decoder explicitly removes that outgoing control and leaves the opening anchor without an incoming control for this encoding. Editing can expose handles the decoded path does not have.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: closing-curve walkers disagree on a degenerate closing edge
- confidence: sure

## Built-in insert extras accept malformed geometry through the custom-kind branch
- where: packages/core/src/interactions/actions/insertDeps.ts:24 (InsertExtras)
- scenario: A consumer calling the documented insert dep with a built-in line and only its bounds can pass `{ kind: 'line' }` and omit both of the required endpoints. The open custom-kind branch accepts the same built-in discriminant, so callers get no type error for geometry the line factory needs.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: the custom-kind branch overlaps every built-in discriminant
- confidence: likely

## Moving an implicit anchor after Close breaks the preceding subpath's closing curve
- where: packages/core/src/interactions/actions/edit-anchors/geometry.ts:118 (translateAnchor)
- scenario: Edit `M0 0 C0 20 20 20 0 0 Z L30 0` and move the implicit anchor that starts the line after Close. It shares the opening Move coordinate, so the edit moves that coordinate, but its anchor record lacks the preceding curve's closing endpoint index. The cubic still ends at the old point and Close acquires a straight edge back to the new point. On the next enumeration the former closing endpoint also becomes a separate anchor, shifting the selection indices.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the implicit anchor shares one coordinate of a folded anchor without its closing coordinate
- confidence: sure

## Files read

packages/core/src/interactions/actions/actionGroups.ts
packages/core/src/interactions/actions/actionParamSchema.ts
packages/core/src/interactions/actions/actionParams.extension.fixture.ts
packages/core/src/interactions/actions/actionParams.typetest.ts
packages/core/src/interactions/actions/admitsChild.ts
packages/core/src/interactions/actions/canSwap.ts
packages/core/src/interactions/actions/defaultCommitAdapter.ts
packages/core/src/interactions/actions/depSchema.ts
packages/core/src/interactions/actions/drawnBoxes.ts
packages/core/src/interactions/actions/dropVerdict.ts
packages/core/src/interactions/actions/duplicateOffset.ts
packages/core/src/interactions/actions/edit-anchors/geometry.ts
packages/core/src/interactions/actions/edit-anchors/params.ts
packages/core/src/interactions/actions/editAnchorsDep.ts
packages/core/src/interactions/actions/editDeps.ts
packages/core/src/interactions/actions/engineDeps.ts
packages/core/src/interactions/actions/finiteFrame.ts
packages/core/src/interactions/actions/followerMoves.ts
packages/core/src/interactions/actions/geometryProjection.ts
packages/core/src/interactions/actions/gestureFrames.ts
packages/core/src/interactions/actions/groupSlot.ts
packages/core/src/interactions/actions/hitSelection.ts
packages/core/src/interactions/actions/ingestionDeps.ts
packages/core/src/interactions/actions/insertDeps.ts
packages/core/src/interactions/actions/layoutDeps.ts
packages/core/src/interactions/actions/magnification.ts
packages/core/src/interactions/actions/moveNodes.ts

<!-- done: 4 findings, files read: 27 -->
