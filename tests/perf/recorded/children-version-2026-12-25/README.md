# `Scene.childrenVersion` following what a child derives from (2026-12-25)

`tests/perf/scene/plot-summary.bench.ts` on keiei, alone on the node, in the order before, after, before, after.
"Before" is `sceneTouches.ts` at 8454f25ab7, which follows only the ids a write names.

- `walk/`: the first fix (295dbfbca4), which walked what a change reached.
- `index/`: the one kept (5576ddd8d7), which looks up the derived nodes under a moved container.

Medians at 40,000 marks, in ms, each of the two runs given:

| Case | Before (`index/`) | Walk | Index |
|---|---|---|---|
| Read after the plot moves, with a node elsewhere deriving from a mark | 0.0047, 0.0069 | 5.14, 5.95 | 0.0068, 0.0099 |
| Read after the plot moves, nothing derived | 0.0006, 0.0006 | 0.0006, 0.0007 | 0.0006, 0.0006 |
| Read after one mark's data is written | 4.25, 4.50 | 4.96, 5.23 | 4.35, 4.59 |
| Repeat read | 0.0004, 0.0004 | 0.0004, 0.0004 | 0.0004, 0.0004 |
| Whole repeat frame | 0.056, 0.068 | 0.061, 0.051 | 0.056, 0.047 |

The index is built again on the first read after the tree or a derivation changes, once for each linked node and each
container above it. That rebuild is not timed here.
