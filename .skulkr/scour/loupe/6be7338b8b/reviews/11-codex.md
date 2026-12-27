# loupe single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked loupe aim and lifecycle, pixel sources and composition, the eyedropper, magnification geometry, and input actions against the existing ledger.

## Findings

- **A rejected clipboard write bypasses the color-copy fallback** (low). `packages/loupe/src/actions.ts:121` calls the refusal callback for a write that resolves to false but handles no rejection. A host whose clipboard adapter rejects instead leaves users without the fallback color they could copy manually and can produce an unhandled promise rejection.
