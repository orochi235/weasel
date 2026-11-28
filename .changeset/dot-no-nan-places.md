---
'@weasel-js/diagram-formats': patch
---

Writing DOT leaves out every `pos` and the `bb` when a shape's place or size is not a finite number, instead of writing `NaN`.

<!-- entry: fix data -->
