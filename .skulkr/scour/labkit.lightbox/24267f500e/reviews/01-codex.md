# labkit.part1_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked lightbox interaction and modal lifecycle, URL hash synchronization and serialization, and overview mark placement.

## Findings

- **Content added outside an open lightbox remains interactive** (medium). `packages/labkit/src/lightbox/modal.ts:47` marks the siblings present when the lightbox opens. The modal effect does not track later additions outside the kept elements. A newly mounted sibling can therefore enter keyboard navigation while the expanded view still declares itself modal.

The two existing ledger entries cover Escape and focus handling across documents. This finding concerns changes in the same document while the lightbox stays open.
