---
'@weasel-js/diagram-formats': minor
---

A chart or sequence diagram inside a group or container on a diagram page is kept when the diagram is exported to Diagram JSON and reopened.

`GraphPage.embeds` holds each such plot or sequence (`PageEmbed`: its `kind`, `id`, `box` from the page's corner, the `container` or lane it sits in, and its `data`). `documentSpecs` draws one in the container it names, else in a group of its own. Graph-only formats (DOT, Mermaid, draw-style XML) leave embeds out with a warning.

<!-- entry: new api data -->
