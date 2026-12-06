# svg.part3 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on SVG export definitions, shape and text handling, referenced elements, and SMIL timing.

## Findings

- **Referenced symbols still bypass conditional rendering checks** (existing finding previously carried in `svg.part2_1`, still present). `packages/svg/src/use.ts:55` handles a symbol directly and at line 73 passes its children to the ordinary element walker. The symbol itself never reaches the conditional checks in `packages/svg/src/parse.ts:215`, so artwork can appear even when the referenced symbol's language condition does not match.
- **The earlier authored-ID collision with generated definitions is addressed for authored node IDs.** `packages/svg/src/serialize.ts:49` now reserves those IDs before allocating paint definitions.

No new distinct finding confirmed in this pass.
