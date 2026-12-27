---
'@weasel-js/registry': major
---

`sweepVocabulary` holds a `'read'` key that `base` or `given` already sets to the file without that key as well

A value read as if the key were left out is now reported, even where it differs from the one `base` sets. Give such a key values that differ from leaving it unset, and list its default under `same`.

<!-- entry: breaking fix -->
