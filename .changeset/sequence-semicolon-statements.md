---
'@weasel-js/diagram-formats': major
---

A Mermaid sequence diagram ends a statement at a `;` as Mermaid does, so `sequenceDiagram; A->>B: Ready` and two messages on one line import whole, and text after the header keyword is read as a statement.

Text after `sequenceDiagram` on its line that is no statement now fails to import, naming the line, where it used to be dropped; move it to a line of its own or delete it.

<!-- entry: breaking fix -->
