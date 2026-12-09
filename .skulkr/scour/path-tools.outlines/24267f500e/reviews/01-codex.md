# path-tools.part2_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked outline conversion and replacement, overlay wiring, cut and join metadata, live edits, and path-effect settings and source visibility.

## Findings

- **Joining a vertex-colored path to a solid-filled path can lose the vertex colors** (medium). `packages/path-tools/src/pathCommands/joinAnchorData.ts:77` passes the node's `Fill` wrapper to the solid-color reader. The color is under `fill.paint`, so a regular solid-filled path supplies no fallback channels. The join then fails to produce a color array for the combined anchors, losing the original color variation.
- **Joining a default-width stroke can inherit the other path's width** (low, existing ledger finding, still present). `packages/path-tools/src/pathCommands/joinAnchorData.ts:72` fills missing per-anchor widths with a fallback sentinel when the source omits its base width. The merged path resolves the sentinel against the retained stroke's width, which can differ from the source's implicit width of one.
