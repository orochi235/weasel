# diagram.part3_2 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of marks, selection mirroring, off-page connectors, outline intersections, ports, and radial layout.

## Text marks can be measured in a different font from the one drawn

`packages/diagram/src/marks.ts:151` measures text using the mark's partial style. The scene mark receives the resolved style at line 167, which can include a different inherited font size or family. This makes the allocated size and position disagree with the rendered text when a theme or owning node supplies the font. Measure with the same resolved style used for drawing.
