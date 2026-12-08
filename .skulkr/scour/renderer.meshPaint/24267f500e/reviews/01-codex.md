# renderer.part1_6 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass covered mesh-paint handles and patch geometry, bake-cache limits, gradient conversion, and shader registration.

## Findings

- **Translating a mesh paint far from the origin can merge separate editor handles** (medium). `packages/renderer/src/meshPaint/handles.ts:48` scales the point-matching tolerance by the magnitude of each coordinate, so the same gap can qualify as coincident after a translation. At an x coordinate near one billion the tolerance is about one unit, enough to combine distinct points of the same kind across patches. The combined handle then writes one position to all its references, moving or collapsing geometry the user intended to leave alone.
