---
'@weasel-js/diagram-formats': major
---

A Mermaid radar curve that names its values by axis is refused with its line when an axis id is declared twice.

Positional curves over repeated axis ids still read. Give each axis its own id, or list the curve's values in axis order:

```text
axis fixed["Fixed"], variable["Variable"]
curve budget{fixed: 4, variable: 2}
curve budget{4, 2}
```

<!-- entry: breaking fix -->
