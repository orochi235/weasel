# diagram.containers — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of region traits and title geometry, lane stacking and resize, insertion, and release actions.

## Container hit testing ignores headers supplied by the layout

`packages/diagram/src/containers/canDropInto.ts:101` and `packages/diagram/src/containers/containerTitle.ts:34` use the header on the container trait directly. The registered layouts can supply a header when the trait omits it, and `regionHeaderOf` exposes that resolved header. For a region using the layout's default, insertion treats the reserved header strip as body and a double-click there cannot take the header-edit path. Use the resolved header for both interactions so their boundaries agree with layout.
