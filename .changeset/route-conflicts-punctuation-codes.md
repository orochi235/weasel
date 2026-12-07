---
'@weasel-js/routing': patch
---

The route-conflict check reports a binding naming a punctuation key's `code` against one naming the character that key types.

It reads the key as a US layout does, Shift included: Shift with `BracketRight` meets `'}'`, and `BracketRight` alone meets `']'`.

<!-- entry: fix -->
