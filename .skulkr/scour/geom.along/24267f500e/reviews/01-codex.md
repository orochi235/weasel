# geom.part1_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered 3D vectors and matrices, ray queries, affine transforms, length tables, angles, boxes, and BVH traversal.

## Finite ray-box entry distances can overflow before division

Low severity. Confirmed by source inspection in `packages/geom/src/3d/ray3.ts` at `intersectRayAabb` and `packages/geom/src/bvh/bvhQuery.ts` at `entry`. Opposite-sign finite bounds and origins can make the intermediate subtraction overflow even when dividing by the ray direction would give a small finite parameter. The direct query can return infinity or miss, and a bounded hierarchy raycast can discard the intersected box. Verified the arithmetic in Node: a bound of 1e308, origin of -1e308, and direction of 1e308 yield infinity instead of parameter 2. Recover the quotient with scaled arithmetic when finite inputs overflow the subtraction.
