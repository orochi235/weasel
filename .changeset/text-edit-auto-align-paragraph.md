---
'@weasel-js/text-dom': patch
---

An unwrapped `direction: 'auto'` text being edited stays anchored where the canvas anchors it when its first paragraph is followed by a line separator or a line the browser opened as a block.

<!-- entry: fix visual -->
