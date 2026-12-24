# renderer.testing_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked fake GPU and WebGL recording, batch and paint fixtures, and the browser parity harness.

## Findings

- **The parity diff can ignore trailing pixels in the second buffer** (low, existing length-mismatch finding with corrected impact). `packages/renderer/src/testing/parityHarness.ts:224` iterates only over the first buffer and never compares lengths, so matching leading bytes followed by extra bytes in the second buffer can report zero mismatches. A shorter second buffer can set the maximum difference to NaN. On current main a compared missing pixel increments the mismatch count because the NaN delta fails the tolerance check.
