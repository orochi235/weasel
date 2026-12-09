---
'@weasel-js/ui': patch
---

A `Badge` with a tooltip and no `aria-label` is named by its label's text even when the label is markup, such as `<strong>Draft</strong>`, and warns in development when its label has no text to name it by.

<!-- entry: fix -->
