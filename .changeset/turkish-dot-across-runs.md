---
'@weasel-js/text': patch
---

A lowercased Turkish `I` followed by a combining dot above draws as `i` when the two sit in differently styled runs, as it does within one run; the same holds for any mark a language's case mapping drops.

<!-- entry: fix visual -->
