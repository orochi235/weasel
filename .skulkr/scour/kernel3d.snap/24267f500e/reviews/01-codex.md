# kernel3d_4 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered 3D projection, screen pose remapping, snap boxes, landing points, and projected marks.

## Snap marks can show through the far clipping plane

Low severity. Confirmed by source inspection in `packages/kernel3d/src/snap/marks.ts` at `projectSnapMarks`, `packages/kernel3d/src/project.ts` at `projectPoint`, and `packages/kernel3d/src/screen.ts` at `projectAabbToScreen`. The mark projector relies on a point projection that checks the near plane only. A marker wholly past the far plane can still become a screen-space overlay, even though the scene box at the same depth projects to nothing for selection. Apply the viewport's far-plane visibility check when projecting snap marks.
