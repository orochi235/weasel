# path-tools.part1_5 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked path-edit host state and mode integration, handle snapping, Knead targeting and gesture updates, and public settings and exports.

## Findings

- **Knead can apply a brush movement twice to the same path** (low). `packages/path-tools/src/knead/kneadTargets.ts:29` expands selected groups into leaves without deduplicating the result. If operands contain both a group and one of its editable path descendants, that path enters the target list twice. At `packages/path-tools/src/knead/knead.ts:92` the second visit starts from the first visit's updated geometry and applies the same pointer movement again, making that path respond more strongly to the brush.
