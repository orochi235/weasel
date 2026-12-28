---
'@weasel-js/ui': patch
'@weasel-js/labkit': patch
'@weasel-js/forge': patch
---

A setting whose default is `undefined` goes back there by hand: emptied text writes `undefined`, and a checkbox steps on, off, then not set.

`onChange` hands over `undefined`, where it handed over `''` for emptied text. Off stays a value of its own, drawn apart from not set.

<!-- entry: fix behavior -->
