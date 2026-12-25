---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid sankey reads a whole CSV row whose source opens with `accTitle:` or `accDescr:` as a link; a line that is not a whole row stays accessibility text.

<!-- entry: fix data -->
