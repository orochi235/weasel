---
'@weasel-js/forge': patch
---

Prop controls and the API table read a story under the referenced tsconfig that includes it, as tsserver does. A Vite app whose `tsconfig.json` only references `tsconfig.app.json` gets that config's `paths` and `jsx`.

<!-- entry: fix -->
