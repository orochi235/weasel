---
'@weasel-js/svg': patch
---

Text exported to SVG reads back with the line break characters it was written with: a carriage return, CR LF, vertical tab, form feed, or Unicode line or paragraph separator no longer comes back as a plain newline.

<!-- entry: fix -->
