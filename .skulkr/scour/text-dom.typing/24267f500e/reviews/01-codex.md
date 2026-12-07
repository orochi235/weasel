# text-dom_3 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on selection restore, scroll and focus, run styling, and typing and composition callbacks.

## Findings

- **Selection restoration and typing checks use the ambient window** (same cross-document finding as `text-dom_2`). `packages/text-dom/src/overlaySelection.ts:32` writes to the ambient selection after resolving offsets in the overlay, and `packages/text-dom/src/overlayTyping.ts:130` reads that selection when deciding how to insert text. For a same-origin iframe overlay this can leave the caret unrestored after rewriting runs and skip typing behavior that depends on the current selection.

No new distinct finding confirmed in this pass.
