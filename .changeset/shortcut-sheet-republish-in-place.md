---
'@weasel-js/editor': patch
---

A `usePublishEditorTools` caller passing a new `toolSets` array each render keeps its place, so an older canvas re-rendering no longer takes the shortcut sheet back from a newer one.

<!-- entry: fix -->
