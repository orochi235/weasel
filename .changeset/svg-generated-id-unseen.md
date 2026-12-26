---
'@weasel-js/svg': patch
---

The ids `parseSvg` gives animated elements that have none no longer match the document's own selectors, such as `[id]`. They never repeat one an element already has either.

<!-- entry: fix -->
