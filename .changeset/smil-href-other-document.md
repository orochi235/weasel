---
'@weasel-js/svg': patch
---

`parseSvg` leaves out, with a warning, a SMIL animation whose `href` names an element in another document, rather than animating the element it sits in.

<!-- entry: fix -->
