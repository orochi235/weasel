---
'@weasel-js/forge': patch
---

Prop controls and the API table read a story's component under the referenced project that includes it, so a Vite app whose `tsconfig.json` only references `tsconfig.app.json` resolves its `paths` aliases and `jsx` setting.

<!-- entry: fix -->
