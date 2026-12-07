# path-tools.part1_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked action parameter wiring, anchor selection and bridging, curvature comb rendering, constraint creation, and overlay marks and hit testing.

## Findings

- **Reversing anchor selection can add a duplicate constraint** (low). `packages/path-tools/src/constraints/anchorConstraints.ts:54` builds ordered pairs from selection order, and the comparison at line 109 tests structural equality. Horizontal, vertical, and coincident constraints express the same condition with the pair reversed, so applying one in the other order can add a second constraint. The overlapping marks look like one, and deleting the selected mark leaves the equivalent constraint active.
- **The ends of a visible length-constraint mark fall outside its click target** (low). `packages/path-tools/src/constraints/constraintGlyphs.ts:106` draws ticks eight pixels from the center and three pixels to either side. The hit tester at line 205 uses an eight-pixel radius from the center, so the tick tips lie outside the hit area even before stroke width is considered.
