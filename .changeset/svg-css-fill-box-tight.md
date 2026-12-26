---
'@weasel-js/svg': patch
---

CSS `transform-box: fill-box` and `stroke-box` measure what the element draws in a parsed SVG. That is a stroke's caps and miters, each child through its transforms, and what a `<use>` copies.

<!-- entry: fix visual -->
