---
"@weasel-js/gestures": minor
---

`HeldPointers.settle(event)` brings the holds up to date with a pointer event the element has not heard yet.

Call it before `has` or `count` in a listener that runs ahead of the element's own, such as one capturing on the document.

<!-- entry: api -->
