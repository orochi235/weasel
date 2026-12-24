# pdf_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked group compositing and raster fallback, image embedding and placement, path operators, and PDF object and number serialization.

## Findings

- **PDF image crops can leave blank strips where the scene repeats edge pixels** (low, existing ledger finding, still present). `packages/pdf/src/images.ts:139` positions the source bitmap and clips it to the destination. If the crop extends past the source image, part of the destination has no bitmap behind it and stays blank in the PDF.

No new distinct finding confirmed in this pass.
