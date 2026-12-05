# geom.paths.part2_3 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered snipping, curve fitting, Spiro paths, subpath splitting, transforms, endpoint edits, tweening, winding, and zigzag geometry.

## Translating a path can leave its implicit first point behind

Medium severity. Confirmed by source inspection in `packages/geom/src/paths/transform.ts` at `translatePolygonCopy` and `packages/geom/src/paths/transformPath.ts` at `transformPolygon`. The path reader starts an origin-free polygon at local zero when its first drawing command has no move. The transform maps the stored coordinates and retains the command stream. When the output remains origin-free, the implicit start is still zero. The first segment can change length or direction during translation, and a closing edge can move to the wrong point. The transform needs to preserve the mapped start for this command form.

## Automatic tween alignment can change compound fills at the destination

Medium severity. Confirmed by source inspection in `packages/geom/src/paths/tweenPaths.ts` at `prepareTween` and `matchContours`. Automatic alignment can reverse each destination contour independently, and the result at the destination endpoint serializes those matched contours with the destination fill rule. With nonzero fill, reversing an inner contour alone can fill a hole or open a new one. This can violate the promised destination appearance even when every outline is geometrically unchanged.
