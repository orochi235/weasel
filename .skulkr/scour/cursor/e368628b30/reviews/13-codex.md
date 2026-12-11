# cursor single-pass review

Reviewed the twelve-file cursor area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Cursor resolution, painting, fallback, and state ownership | 1 |

## CURSOR-01 · P3 · A size accepted by the resolver can overflow the painted transform

The cursor resolver sends large finite sizes to the painted tier at `packages/cursor/src/resolve.ts:94` without checking whether the resulting transform fits the renderer's numeric representation. The painter checks that the size is finite as a JavaScript number before storing its transform in a Float32Array at `packages/core/src/canvas/paintedCursorLayer.ts:106`. Sizes can pass the first check and produce infinite matrix entries at the second step. Since the sink hides the native cursor for painted cursors, the oversized cursor can disappear instead of showing its fallback.

Static review only. Stopped after one pass.
