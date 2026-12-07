# text-dom_1 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on editing session lifetime, overlay placement, caret offsets, and conversions between DOM and styled runs.

## Findings

- **Opening an editor in another document can set the caret in the wrong selection** (medium). `packages/text-dom/src/editOverlay.ts:89` reads the ambient window's selection after mounting the overlay in the supplied container and focusing it. For a same-origin iframe container mounted by the parent application, the editable range belongs to the iframe document. The requested caret or select-all range is sent to the parent window's selection, so the editor can start at a different caret position or without the intended selection.
