---
'@weasel-js/svg': patch
---

SVG export that writes text as outlines, or falls back to them under `text: 'embed'`, keeps the text's `id` on the outline group, so animations and `decorate` entries naming it still apply.

<!-- entry: fix -->
