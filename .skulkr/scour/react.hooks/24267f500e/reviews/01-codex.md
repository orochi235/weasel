# react_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked React hook lifecycles, notification and settings subscriptions, visible frame scheduling, viewport observers, and resize, motion, and device-pixel-ratio watchers.

## Findings

- **An abandoned React render can leave a notification subscription active** (low, existing ledger finding, still present). `packages/react/src/useNotified.ts:13` subscribes to increment its counter while the component is rendering and discards the unsubscribe function. If the render never commits, that callback can remain registered on a live source despite there being no mounted consumer.

No new distinct finding confirmed in this pass.
