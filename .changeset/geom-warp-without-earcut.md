---
"@weasel-js/geom": major
---

Pin warps move to `@weasel-js/geom/warp/pins`, so `@weasel-js/geom/warp` loads without `earcut`

`pinWarpMap`, `pinWarpSolve`, `pinWarpMesh`, `createArapSolver` with its types and constants, and `applyPathWarp` and `pathWarpMap`, which take a warp of any kind, are imported from the new entry. Everything else stays in `@weasel-js/geom/warp`, the `PathWarp` and `WarpPin` types included. `boxWarpMap`, new there, is the map of a plane or cloth warp.

```ts
// before
import { applyPathWarp, pinWarpMap, planeOver } from '@weasel-js/geom/warp';
// after
import { planeOver } from '@weasel-js/geom/warp';
import { applyPathWarp, pinWarpMap } from '@weasel-js/geom/warp/pins';
```

<!-- entry: rank=5 breaking api -->
