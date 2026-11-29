---
'@weasel-js/text-dom': patch
---

On a right-to-left page, the text editor sets a `direction: 'auto'` paragraph with no letters, such as digits only, left to right, as the canvas does.

<!-- entry: fix visual -->
