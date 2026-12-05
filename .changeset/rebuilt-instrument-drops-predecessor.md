---
'@weasel-js/forge': patch
---

A story's instrument rebuilt for a new source no longer starts from its predecessor's: a story the index moves to another file loads from that file rather than keep the old module, and a new frame URL or a reload of the story's file drops the schema and viewport the replaced frame reported until the new frame reports its own.

<!-- entry: fix -->
