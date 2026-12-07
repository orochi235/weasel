---
'@weasel-js/ui': patch
---

`createDomFocusScope` leaves an SVG element with a `tabindex` out of its tab order, since its targets are HTML elements, so moving focus never lands where `focused` cannot read it.

<!-- entry: fix behavior -->
