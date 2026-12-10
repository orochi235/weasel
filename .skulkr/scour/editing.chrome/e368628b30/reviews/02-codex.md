# editing.chrome — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered resize and rotation affordances, handle paint, selection outlines, and occlusion masks.

## An unfilled foreground shape can hide an outline through its empty interior

Medium severity. Confirmed by source inspection in `packages/editing/src/chrome/outlineMask.ts:60` and `packages/editing/src/chrome/shapeOutline.ts:127`. The mask uses the closed silhouette or its outward offset as a filled occlusion region. A foreground rectangle painted with a stroke and no fill therefore masks a selected outline that lies wholly inside it, even though the stroke never crosses that outline. The mask should use the actual painted stroke region for an unfilled shape.

## An open outline can keep a stale stroke shape after a cap change

Low severity. Confirmed by source inspection in `packages/editing/src/chrome/shapeOutline.ts:132`. An open outline is built using the stroke cap and other stroke details, but its reuse check compares the path, inherited paint and scalar distance. If the derived path identity stays stable and a node's own cap changes without changing the reported reach, the cached outline keeps the old cap. Include the stroke geometry inputs used to build the outline in the reuse check.
