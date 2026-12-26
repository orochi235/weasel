---
'@weasel-js/svg': major
---

Text written as the layout broke it shows the hyphen at a soft-hyphen break

A line the layout wrapped at a soft hyphen draws a hyphen there, but the laid SVG export wrote the source's U+00AD,
which a positioned tspan never wraps at and so never shows. The line now ends in the hyphen the layout draws, in a
tspan marked `data-weasel-hyphen`, which the reader takes back as the soft hyphen, so the text reopens unchanged. A
soft hyphen the line runs past is written as it was.

<!-- entry: breaking fix visual -->
