## EffectChart applies its canvas class to the wrapper
- where: packages/diagram/src/effect/EffectChart.tsx:148 (EffectChart)
- scenario: A host passes `className="effect-canvas"` and queries `canvas.effect-canvas` to focus or style the chart canvas. The query finds nothing because `DiagramView` applies that class to its wrapping div, while the chart promises a class for the canvas element.
- evidence: read
- severity: low
- fix: packages/diagram/src/DiagramView.tsx
- size: design
- cause: wrapper class used as canvas class
- confidence: sure

## Rack editor can accept a typed chain option that disagrees with reordering
- where: packages/diagram/src/effect/EffectEditor.tsx:31 (EffectEditorLookProps)
- scenario: A caller passes a reusable `RackOptions` object with `chain: ['c', 'b', 'a']` to the editor for a pipeline wired `a → b → c`. The variable typechecks against the editor's `Omit<RackOptions, 'chain'>`, and the editor passes the object through to `rack`, which draws the supplied order. Dragging in that view rewires using `mainChain` and therefore interprets the visible order against a different chain. The editor should draw the same chain that it edits.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts
- size: function
- cause: omitted option survives structural assignment and forwarding
- confidence: sure

## Reordering can create a control feedback loop that stops stages from running
- where: packages/diagram/src/effect/chainEdit.ts:126 (rewireChain)
- scenario: Three stages with compatible data inputs and outputs form `a → b → c`, and a separate control output on `a` feeds a control input on `c`. Move `c` to gap 0. The data path becomes `c → a → b` and passes the chain check, but the retained control wire closes `c → a → c`. The pipeline runner skips both stages. Reject the drop when it introduces that cycle.
- evidence: read
- severity: medium
- size: function
- cause: acceptance checks only the data path
- confidence: sure

## A split accepts a multi-wire input even though it compares a scalar
- where: packages/diagram/src/effect/check.ts:22 (splitProblem)
- scenario: A numeric decision has a cut at 0.5 and uses a `many: true` numeric port as its split input. Connect two oscillators to that port. Validation accepts it, and the runner hands the decision an array of both reached values. The shipped decision evaluator compares the array to the cut, so two numeric values coerce to NaN and select the lowest band. Validation should flag the non-scalar split input.
- evidence: read
- severity: medium
- size: line
- cause: split validation checks existence without cardinality
- confidence: sure

## Pipeline diagnostics miss collisions with generated cluster title ids
- where: packages/diagram/src/effect/check.ts:69 (checkPipeline)
- scenario: A labeled cluster `g` holds a stage whose id is `g/label`. The declared ids are distinct and validation returns no problems, but the chart's node graph generates a title with id `g/label` and `diagramScene` throws. The diagnostics should identify the collision so a host can repair it.
- evidence: read
- severity: medium
- size: function
- cause: uniqueness checks only cover declared ids
- confidence: sure

## Deleting a cluster can also delete a separate visible box
- where: packages/diagram/src/effect/clusterEdit.ts:121 (removeClusters)
- scenario: An imported document lists cluster `inner` under both `first` and `second`, and `second` has its own box and no other declared member. The node graph shows `inner` in `first` under the first-claim rule and `second` as a separate empty box. Select `inner` and press Delete. Pruning the raw member list also deletes `second` and its box, even though it held nothing in the drawing before the delete.
- evidence: read
- severity: low
- size: line
- cause: removal prunes raw declarations instead of settled memberships
- confidence: sure

## Cluster diagnostics blame the membership the drawing actually uses
- where: packages/diagram/src/effect/check.ts:180 (checkPipeline)
- scenario: In declaration order, `A` names `B`, `B` names `A`, and `C` also names `A`. Put a stage in `B` so all three clusters are visible. The drawing rejects `B`'s claim to `A` because it closes a cycle, then accepts `C`'s claim. The checker reports the loop and also tells the host that `C`'s valid membership of `A` is a duplicate of `B`'s rejected one. Removing the reported duplicate changes the displayed tree.
- evidence: read
- severity: low
- size: function
- cause: diagnostic ownership ignores rejected cyclic memberships
- confidence: sure

## Files read

packages/diagram/src/effect/EffectChart.tsx
packages/diagram/src/effect/EffectEditor.tsx
packages/diagram/src/effect/chainEdit.ts
packages/diagram/src/effect/check.ts
packages/diagram/src/effect/clusterEdit.ts

<!-- done: 7 findings, files read: 5 -->
