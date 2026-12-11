---
'@weasel-js/text': patch
---

Synthesized small caps keep a combining accent on its letter, so a decomposed `é` draws as one small capital with its accent rather than a small `E` beside a full-size accent.

<!-- entry: fix visual -->
