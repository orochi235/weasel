# guides.layout_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered per-container dispatch, snap selection, arrangements, group-drop followers, freeform and sequence strategies, shelf packing, and quadtree placement.

## Multi-item drop previews can disagree with an offer-dependent snap policy

Medium severity. Confirmed by source inspection in `packages/guides/src/layout/strategies/followers.ts` at `wholeDropLandings` and `packages/guides/src/layout/strategies/quadtree.ts` at `getDropTargets` and `landed`. The optimization reuses follower picks from the offer set without the lead whenever the lead does not overlap a picked cell. A custom snap is allowed to consider the entire offer set. For example, a snap that takes a target only when it has an alternative can reject a follower after its unchosen alternative is taken by the lead. The lead was still advertised as valid, and the later placement can produce a map containing the lead alone. Evaluate the complete drop against the same offers for preview and placement, or explicitly constrain the optimization to snap policies with stable rankings under removal.
