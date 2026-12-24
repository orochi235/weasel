# paint_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked color parsing and conversion, hex and alpha helpers, stroke alignment, gradient sampling and paint interpolation.

## Findings

- **Alpha editing rewrites malformed eight-digit hex strings** (low). `packages/paint/src/hexAlpha.ts:27` uses `toHex8`, which returns malformed strings unchanged. The subsequent prefix and length checks can still admit a malformed value and replace its last two characters. When the invalid characters are confined to the alpha suffix, an alpha edit silently turns an invalid color into a valid one, despite the helper's pass-through behavior for non-hex input.
