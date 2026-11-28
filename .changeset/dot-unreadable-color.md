---
'@weasel-js/diagram-formats': patch
---

Writing DOT leaves out a color Graphviz cannot read, such as a CSS variable, and warns that it did, rather than writing it raw.

<!-- entry: fix -->
