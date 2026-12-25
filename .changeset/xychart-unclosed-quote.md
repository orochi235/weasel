---
'@weasel-js/diagram-formats': major
---

A Mermaid XY chart whose category or value list leaves a quote open fails to import, naming the line, instead of reading the quote and what follows it as a category.

A file holding such a list, like `x-axis [Jan, "February, March]`, needs the quote closed: `x-axis [Jan, "February", March]`.

<!-- entry: breaking fix -->
