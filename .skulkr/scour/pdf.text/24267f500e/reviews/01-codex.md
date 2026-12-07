# pdf_4 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked stroke styles and marker handling, text layout and segment emission, outline fallback, and PDF assembly.

## Findings

- **PDF export can turn a dashed stroke with markers into a solid line** (low). `packages/pdf/src/strokeOps.ts:66` uses the original path length to decide whether the dash count exceeds the rendering cap. The renderer's ribbon code subtracts marker insets from open subpaths before making that decision. A stroke near the cap can therefore retain its dashes in the scene while the PDF emits a solid shaft.
