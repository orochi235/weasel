# quantity_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked band interval edits, composite quantity formatting, unit registration and display, locale selection, and endless range handling.

## Findings

- **Resizing a banded range can produce infinite interior seams from finite endpoints** (low). `packages/quantity/src/bands.ts:164` multiplies a band length by the available range before dividing by the old total. For large finite domains the multiplication can overflow even when the proportional result would be finite. The function still pins the outer endpoint to the requested finite value, leaving an invalid band order.
