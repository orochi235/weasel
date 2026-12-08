# path-tools.pen_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked draft state and reset, endpoint picking, cursor and close hints, tool bindings, and the pen harness.

## Findings

- **The Pen preview can disagree with the actual endpoint placement** (low). `packages/path-tools/src/pen/penTrail.ts:30` computes the rubber band and close hint from the generic snap result. The click uses `placeAt`, which gives an eligible existing endpoint priority over that result. Near an existing endpoint, the preview can therefore show the draft closing onto its first anchor while the actual click lands on the existing path instead.
