# core.interactions.actions.part2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed action options and dependency helpers, path commands, coordinate mapping, previews and overlays, run lifecycle, transform targets, snapping contracts, spatial references, registration hooks, and test helpers. One finding from static inspection.

### Medium — Transforming the same selection can affect different nodes depending on selection order

`packages/core/src/interactions/actions/selectionSubtree.ts:49` marks a node visited before checking whether it should be skipped as a path-only dependency. If such a node is reached indirectly from a pose-derived selection first, a later explicit selection of that node is ignored. If it is explicitly selected first, it is included. `shapeSources` repeats the same ordering at line 73. A transform can therefore omit an explicitly selected node based on which selected item the walk processes first.
