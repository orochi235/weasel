# Theme editor semantic drawer, 2026-12-26

`tests/perf/theme-editor-drawer.ts` against three versions of `apps/theme-editor/src`, `packages/theme/src` and
`packages/registry/src`, by turns in one job on keiei (Apple M2, Node 26.8.2, `onto do --kind bench --quiet --max-cores 2`),
five runs each (`run.sh`; raw runs in `keiei/`, load in `keiei/conditions.txt`):

- **main**: 36abbf2ca7, before the drawer asked derive which rules it can start on (it read `ruleTargets` off the
  workbench's views);
- **branch**: 06fcbefd01, the drawer fix (`ruleSearch`: a derive per candidate rule per selection);
- **after**: the ramp generators answering a repeat from memory (b24a319d67), synced at acf82c9f4e.

Measured, ms, the median of each run's median (range over the five runs):

| case | main | branch | after |
|---|---:|---:|---:|
| first open in the process: surface, light branch | 0.98 (0.96–1.16) | 84.18 (84.06–84.81) | 8.75 (8.69–12.17) |
| open: surface (ref by mode), light branch | 0.23 (0.23–0.31) | 82.24 (81.68–83.84) | 6.84 (6.72–7.95) |
| open: secondary-fg (flat contrast rule) | 0.35 (0.34–0.36) | 163.61 (162.49–165.80) | 12.60 (12.50–12.89) |
| open: picked (flat step rule, lists gray) | 0.37 (0.36–0.39) | 605.89 (596.54–608.62) | 56.66 (55.98–60.16) |
| steps: picked, secondary ramp | 0.00 | 125.87 (125.38–164.25) | 11.83 (11.77–11.96) |
| steps: picked, gray ramp | 0.00 | 426.44 (424.58–429.58) | 39.68 (39.34–40.96) |
| derive: weasel, one selection | 6.92 (6.86–6.98) | 6.83 (6.79–7.04) | 0.52 (0.51–0.53) |
| derive: weasel, swatch gates changed each call | 14.07 (14.00–16.81) | 14.42 (13.98–14.72) | 14.03 (13.99–14.59) |

On main the Step options were the step list read at open, so listing them cost nothing more. The drawer's own React
render is not timed in any column. Memory the memo holds is not measured; estimated at under 150 KB at its cap (64
answers a generator, each a step-to-hex map and its key).
