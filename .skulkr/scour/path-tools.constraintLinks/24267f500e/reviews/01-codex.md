# path-tools.part1_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked constraint solving and propagation, anchor linking, constraint overlays, drape gestures, and insertion at curve extrema.

## Findings

- **Link Anchor can snap to a farther anchor on a different path** (low). `packages/path-tools/src/constraints/linkAnchor.ts:111` keeps the first path in reverse render order with an anchor in reach. It measures the nearest anchor within each path but never compares distances between paths. A higher-stacked shape can take the link even when the drop is directly on an eligible anchor of another shape.
