# diagram.effect.part2_1 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of the main chain, rack and lane routing, manual look routes, node graph placement, and automatic positioning.

## A flagged type mismatch can steer the editor's main chain

`packages/diagram/src/effect/mainChain.ts:12` builds its path from drawable wires. The drawing layer intentionally keeps visible wires whose connected ports have incompatible types, but the chain skips only control wires. A broken data connection can consequently determine the main line shown by the rack and used for chain reorder, even though it cannot carry a valid signal. Exclude incompatible connections from chain discovery while keeping them visible as diagnostics.
