# text-dom_2 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on overlay listeners, history, frame following, and draft state.

## Findings

- **An editor mounted in another document misses its own document's events** (existing ledger finding, still present). `packages/text-dom/src/overlayListeners.ts:80` registers outside presses and selection changes on the ambient document. A same-origin iframe overlay may still receive its direct input events, while its selection changes and outside presses fail to reach the listeners that update editor state or commit the edit.

No new distinct finding confirmed in this pass.
