---
'@weasel-js/diagram-formats': minor
---

A network, BPMN, or org chart diagram saved as Diagram JSON reopens as its own diagram type rather than as a flowchart.

A graph page now records its diagram type as `GraphPage.type` where its `notation` cannot tell it, and keeps it on its scene page beside the notation (`GraphPageSettings.type`); `documentSpecs` opens a document as that type. The graph page templates for those types carry it too.

<!-- entry: fix api data -->
