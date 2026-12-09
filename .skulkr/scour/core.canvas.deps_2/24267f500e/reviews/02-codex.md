# core.canvas.deps_2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Compared all 16 area files with the prior reviewed state and inspected changed code and its callers. Reviewed the new painter-content filtering in `pathLeaf.ts`, including how callers provide the key list for a converted outline. The existing preview finding still applies. No runtime tests run.

### Low — Switching the canvas API can leave a preview attached to the old canvas

`packages/core/src/canvas/deps/previewPaths.ts:33` retains the original layer registration across preview updates. When the canvas API getter begins returning a new canvas, the next preview can request a redraw there while its layer remains registered on the old canvas.
