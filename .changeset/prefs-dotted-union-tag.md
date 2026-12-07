---
'@weasel-js/prefs-schema': minor
'@weasel-js/prefs': minor
'@weasel-js/ui': patch
'@weasel-js/labkit': patch
---

A union whose `tag` is dotted (`'paint.type'`) reads and writes its tag as a field of a field. Its picker, its stored value, and which variant's conditions apply now agree, and `prefTaggedAs(union, value, key)` sets the tag that way.

<!-- entry: fix api -->
