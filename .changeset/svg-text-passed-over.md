---
'@weasel-js/svg': patch
---

Importing an SVG `<text>` leaves out the text of its `<title>`, metadata, and any element whose `systemLanguage` or `requiredExtensions` fails.

<!-- entry: fix visual -->
