---
'@weasel-js/ui': patch
---

`createDomFocusScope` moves focus from an element outside its tab order, such as a `tabindex="-1"` element or a radio its group passes over, to the target after it in tab order rather than jumping to a positive `tabindex`.

<!-- entry: fix -->
