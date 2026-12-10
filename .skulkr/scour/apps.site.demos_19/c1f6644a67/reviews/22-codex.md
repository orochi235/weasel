# apps.site.demos.part6_3 single-pass review

Reviewed the eighteen files in this Skulkr area at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo geometry, solver readouts, path controls, and drawing helpers | 1 |

## DEMO63-01 · P3 · The solver scrubber can appear to follow the final step while retaining an earlier selection

The mesh model clamps the stored step index to the last available step when a solve gets shorter (`apps/site/demos/pinWarpSolverLab/meshModel.ts:59`). The scrubber then displays its maximum, but it only switches to following the final result when a change event writes a null selection (`apps/site/demos/pinWarpSolverLab/SolverPanel.tsx:89`). If the next solve grows beyond the stored index, the scrubber moves back into the trace and the mesh shows an intermediate result, even though the user has left the scrubber at its apparent endpoint.

Evidence is from static inspection. Stopped after the requested single pass.
