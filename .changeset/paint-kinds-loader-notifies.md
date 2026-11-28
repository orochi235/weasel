---
'@weasel-js/paint-kinds': patch
---

Declaring a paint kind's loader, or disposing it, notifies `paintKindRegistry`'s subscribers, so a mounted `usePaintKind` that met the kind unknown starts loading it.

<!-- entry: fix -->
