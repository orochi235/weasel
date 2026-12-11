---
'@weasel-js/text-tools': patch
---

A text node with a background, such as a sticky note, keeps drawing its background, edge, and shadow when zoomed out until its text is under 3 px, leaving out only the lines.

<!-- entry: fix visual -->
