---
'@weasel-js/paint-kinds': patch
---

Listing the paint kinds, as `usePaintKinds()` and `useGradientKinds()` do, starts loading the kinds declared with a loader, so a kind bar offers the mesh gradient without the app importing `@weasel-js/paint-kinds/mesh`.

<!-- entry: fix -->
