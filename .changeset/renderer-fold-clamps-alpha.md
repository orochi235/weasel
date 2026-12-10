---
'@weasel-js/renderer': patch
---

A solid with opacity past 1 inside a faded group draws at the same alpha whether or not it joins a batched run: its own alpha is clamped to 1 before the group's applies.

<!-- entry: fix visual -->
