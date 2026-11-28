# parallax audit findings

No defects found that are not already ruled or open in `docs/unruled.md`.

Checked and cleared (read against `deriveParallaxView`, `drawOneLayer`, `viewportWorldRect`, `viewToMat3`):

- `createTiledLayer`'s screen-source inverse `[1/sx, 0, 0, 0, 1/sy, 0, x, y, 1]` is the exact inverse of `viewToMat3` (`tx = -x*sx`).
- The shifted view `view.x - k*period` paired with `translate(k*period)` places copy content consistently with what the source culls against.
- `viewportWorldRect` returns positive sizes under flipped axes, so `tileRange` gets an ordered span.
- `tileRange`'s one-step correction gives the smallest `k` with `(k+1)p > start` and the largest with `kp <= end`.
- `reachable` in `createParallaxLayer` checks exactly the terms of `viewToMat3(inner)`.
- `createParallaxPlane.set` notifying on `zoom: undefined` where none was set is listed as Open in `docs/unruled.md:533`; not repeated here.

## Files read
packages/parallax/src/createParallaxLayer.ts
packages/parallax/src/createParallaxPlane.ts
packages/parallax/src/createTiledLayer.ts
packages/parallax/src/index.ts
packages/parallax/src/pbt.fixture.ts
packages/parallax/src/tileRange.ts

<!-- done: 0 findings, files read: 6 -->
