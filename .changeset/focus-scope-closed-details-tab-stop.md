---
'@weasel-js/ui': patch
---

`createDomFocusScope` keeps a closed `<details>` that has a `tabindex` in its tab order, skipping only the content it hides.

<!-- entry: fix -->
