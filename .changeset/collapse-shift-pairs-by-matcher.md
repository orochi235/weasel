---
'@weasel-js/gestures': major
---

`collapseShiftPairs` folds Shift twins whose modifiers, phases, or MIME filters are spelled differently but match the same input.

`[*:*] click +ctrl +meta` and `[*:*] click +ctrl +meta +mod +shift` fold, as do `[*:*] click` and
`[*:initial,*:engaged] click +shift`, and `paste(text/plain;charset=utf-8)` and `paste(text/plain) +shift`.

<!-- entry: fix -->
