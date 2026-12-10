# core.interactions.actions.part1 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed the 27 files covering action and dependency contracts, drop and swap eligibility, commit adapters, bounds and frame reads, anchor geometry, selection, unit lookup, and move operations. One finding from static inspection.

### Medium — Hidden unit frames can determine measurement and ruler units

`packages/core/src/interactions/actions/magnification.ts:54` collects every scoped node in render order, without checking whether the node or its layer is hidden. The lookup walks the collected frames from front to back. If a hidden scoped frame overlaps a visible one, it can win the lookup and cause ruler or measurement consumers to use the hidden frame's units or magnification for a point on visible content.
