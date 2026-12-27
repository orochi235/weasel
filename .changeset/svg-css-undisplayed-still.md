---
'@weasel-js/svg': patch
---

`parseSvg` leaves out the CSS animations of what `display: none` hides, so one running forever there no longer makes the clip endless.

<!-- entry: fix -->
