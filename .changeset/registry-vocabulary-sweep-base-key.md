---
'@weasel-js/registry': major
---

`sweepVocabulary` tries each key against the file without it, even where `base` sets that key

A reader that reads a key's `base` value and silently drops the samples is now reported. Fix the reader, or the key's rule, where a sweep now reports a fault.

<!-- entry: breaking fix -->
