---
'@weasel-js/ui': patch
---

Clearing a `TokenField` token's text in its default editor makes the token empty, as typing does any other text; a `create` that returns `undefined` for empty text still keeps the token as it was.

<!-- entry: fix -->
