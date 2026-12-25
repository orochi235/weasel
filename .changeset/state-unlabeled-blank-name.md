---
'@weasel-js/diagram-formats': patch
---

A Mermaid state with no text, or a composite state with no label, exports so it reads back unlabeled instead of showing its id.

Such a state is written `state " " as id`, and a blank name read back with nothing described is no text.

<!-- entry: fix data -->
