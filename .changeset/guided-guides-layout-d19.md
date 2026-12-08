---
"@weasel-js/guides": patch
---

`sequenceLayout` calls a sequencer's `centerOf` as a method, so a sequencer written as a class can read its own fields there.

<!-- entry: fix -->
