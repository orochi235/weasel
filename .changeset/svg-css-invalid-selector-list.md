---
'@weasel-js/svg': patch
---

An imported style rule whose selector list holds a selector the parser rejects, such as `rect, :unknown-pseudo`, is dropped whole, as a browser drops it.

<!-- entry: fix visual -->
