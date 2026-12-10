# diagram.part4_2 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review covered scene and region synchronization, stencil insertion, tree layout, self-loops, and waypoint geometry and editing.

## Reordering equally facing ports changes an automatic self-loop

Low severity. Source-confirmed in `packages/diagram/src/selfLoop.ts:34`. A node can have two east-facing ports at distinct heights and a north-facing port. For an unnamed self-loop, the east-facing candidates tie on both dot products, so the reducer keeps the first one. Swapping the two port declarations moves the connector's attachment and changes its path even though the node and port positions are unchanged. The helper documents that the selection is independent of port list order. The automatic selection needs a stable tie-breaker for equal normals.
