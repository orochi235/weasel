---
'@weasel-js/theme': patch
'@weasel-js/react': patch
---

A theme applied again inside a shadow root that moved in from an iframe styles that shadow root, not the parent document.

A component's own rules, held with `adoptCssOnce`, come back the same way: the browser drops a shadow root's adopted sheets as it changes documents.

<!-- entry: fix -->
