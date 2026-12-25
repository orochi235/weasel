# select single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass checked intent precedence, selection normalization and anchors, store notifications, and ancestor traversal.

## Findings

- **The earlier duplicate-ID findings no longer match main.** Ordered ranges pass through `once` at `packages/select/src/select.ts:57`, and toggles normalize the incoming IDs at line 66.
- **The earlier cycle hang no longer matches main.** `packages/select/src/tree.ts:11` rejects a repeated node in a traversal that has yet to find a selected holder.

No new distinct finding confirmed in this pass.
