# apps.site.demos.part4_2 single-pass review

Reviewed the 16 files in the Skulkr area manifest at Weasel main commit `8d3dede03e0e9f8480803c3747164496f77fc13e`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Chart and preference demos, presentation, and the quadtree visualization | 1 |

## DEMO42-01 · P3 · The quadtree overlay omits the boundaries of its leaf cells

`apps/site/demos/QuadtreeDemo.tsx:76` returns from the draw walk before emitting a rectangle for any childless cell. When a node splits into four terminal cells, the overlay draws the parent outline but no internal split lines. The viewer therefore cannot see the partition at its finest level, even though the builder created those four cells. The overlay should show the boundaries of the terminal cells as well.

Evidence is from the tree builder and draw walk. No browser tests ran. Stopped after the requested single pass.
