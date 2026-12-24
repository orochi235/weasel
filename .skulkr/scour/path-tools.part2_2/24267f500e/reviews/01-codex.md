# path-tools.part2_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked effect retargeting and source visibility, path-structure overlays, tool and preset wiring, and the Reach, Resample, Sand, and segment-conversion actions.

## Findings

- **Retargeting an effect can leave its replacement path hidden after release** (medium). `packages/path-tools/src/pathEffects/retarget.ts:64` replaces the path at dependency index 1. When the replacement starts visible, `takenOps` hides it but leaves any `foundHidden` entry from the old path at that index. Release then treats the replacement as already hidden before the effect took it and can leave it hidden in the document.
