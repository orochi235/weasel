---
"@weasel-js/font": patch
---

`fontEmbedding` answers with a loaded face where the same variant is registered again before it returns, rather than with `null`.

<!-- entry: rank=0 fix -->
