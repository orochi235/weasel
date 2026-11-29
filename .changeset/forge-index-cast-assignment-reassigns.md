---
'@weasel-js/forge': patch
---

The story index reads no meta value from a top-level `let` reassigned through a cast or a non-null assertion, such as `(meta as any) = …`.

<!-- entry: fix -->
