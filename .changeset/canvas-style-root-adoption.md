---
"@weasel-js/core": patch
"@weasel-js/react": minor
---

Canvas sizing and touch rules follow the element into another document or shadow root.

`followElementCss(element, ...rules)` installs shared CSS in an element's style root and returns a function that stops tracking it.

<!-- entry: fix api visual -->
