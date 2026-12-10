# diagram-formats.drawXml single-pass review

Reviewed the fourteen-file draw.io format area at Weasel main commit `f93b57052d15f2a0fa558948cf98622d4121b6c0`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Diagram import and export, connector geometry, labels, and style mapping | 1 |

## DRAWXML-01 · P3 · Exported connector labels can shift on edges with explicit ports

At `packages/diagram-formats/src/drawXml/writeEdge.ts:75`, a label anchored near a point is converted to a fraction along a line between node centers and waypoints. The export writes explicit connector ports separately. When those ports put the actual endpoints away from the centers, especially on an edge with bends, the fraction measured on the centerline can land at a different position on the exported connector.

Static review only. Stopped after one pass.
