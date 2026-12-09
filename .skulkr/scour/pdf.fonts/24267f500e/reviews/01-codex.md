# pdf_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked PDF command emission, transform precision, color folding, export helpers, and font embedding and text mapping.

## Findings

- **PDF export can flatten artwork under an invertible transform** (low). `packages/pdf/src/content.ts:14` sets matrix precision from the length of each axis independently. For a strongly sheared transform, two axes can have ordinary lengths and differ only in the decimal places the writer discards. The emitted axes can become identical, making the PDF transform singular and collapsing artwork that still has area in the scene.
