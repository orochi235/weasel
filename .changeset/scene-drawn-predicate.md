---
"@weasel-js/core": major
---

SceneCanvas uses its own draw predicate for chrome in the root and declared views.

Remove `drawnNow` from SceneCanvas props. The lower-level Canvas still accepts it.

<!-- entry: rank=3 fix breaking -->
