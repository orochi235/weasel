# react_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked frame scheduling, settings subscriptions, stylesheet adoption, media and storage helpers, and testing utilities.

## Findings

- **A canceled update can run from a stale frame queue** (low, existing ledger finding, still present). `packages/react/src/scheduledFrame.ts:103` checks the callback's handle only when invoked directly by its clock. An early callback from an earlier queue snapshot can bypass that check after cancellation and rescheduling, cancel the replacement handle, and run the update in the old frame slot.

No new distinct finding confirmed in this pass.
