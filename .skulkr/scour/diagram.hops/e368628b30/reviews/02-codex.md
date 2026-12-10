# diagram.hops — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of crossing detection, hop drawing, drag previews, scene and spec adapters, and lifecycle handling.

## A locked connector can retain line jumps after the editor remounts

`packages/diagram/src/hops/install.ts:89` tracks deferred hop writes only in memory. Turning jumps off skips a locked connector's stored hops and records it in that set. If the editor remounts before the connector is unlocked, the new installer starts with an empty set and jumps already off. The unlock then has no deferred clear to apply. Reconcile stored hops when jumps are off, including after reinstalling the pass.
