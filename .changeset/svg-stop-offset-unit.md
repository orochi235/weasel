---
'@weasel-js/svg': patch
---

A gradient stop whose `offset` carries a unit, such as `0.5px`, is read as having no offset, since SVG takes only a number or a percentage there.

<!-- entry: fix data -->
