---
'@weasel-js/core': major
'@weasel-js/text-tools': patch
---

Each painter keeps its own memoized output when multiple registries draw the same node.

Replace `PAINT_SLOT` in custom painters with a private scope created once per painter by `createNodeMemoScope()`. Pass that scope to `nodeMemo`.

<!-- entry: breaking fix -->
