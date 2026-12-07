---
'@weasel-js/svg': patch
---

SVG import reads unevenly pitched lines at the line height that keeps the span from the first baseline to the last, counting a step over several lines once per line.

<!-- entry: fix -->
