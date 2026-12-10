---
'@weasel-js/ui': patch
---

`Button` and `ActionButton` no longer accept `dangerouslySetInnerHTML` in their types: their content is their own icon and label slots, and React threw on the prop at render.

<!-- entry: fix -->
