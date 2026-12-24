# pdf_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked region export, page resources, gradient shading and opacity, and the PDF verification fixtures.

## Findings

- **PDF export blurs hard stops in OKLab and OKLCH gradients** (low). `packages/pdf/src/shading.ts:103` replaces the original stops with evenly spaced samples for non-RGB gradients. Those samples omit the two sides of a hard stop, so the resulting PDF interpolates across the color break. The exported gradient can show a blended stripe where the scene shows a sharp boundary.
