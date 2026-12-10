## resolveAutoConfig drops the value of a leaf that cannot be auto when its path is in the auto set
- where: packages/labkit/src/config/autoConfig.ts:57 (resolveAutoConfig)
- scenario: a trial is saved while `gap: f.number(8).auto()` is unpinned, so its record holds `auto: ['gap']`; the author then removes `.auto()` because `undefined` must never reach the instrument (as `BaseNode.auto`'s doc says to). Or code calls `setConfig('gap', AUTO)` on a pinned-only leaf; `applyConfigWrite` has no schema and accepts it. In both cases `resolveAutoConfig` collects every leaf in `autoPaths` with no `prefCanAuto` check, drops `gap` (dropAtPath), and `prefAutoValue` gives `undefined`, so the instrument reads `config.gap === undefined` for a leaf declared pinned-only. The row chrome (`rowAuto.ts:72`, `labSource.ts:65`) treats the same leaf as pinned, so the panel shows 8 while the instrument gets undefined. Expected: a path whose leaf cannot be auto is ignored, keeping its stored value.
- evidence: read (autoConfig.ts:57-62; prefs autoReset.ts prefAutoValue; useResolvedConfig.ts passes the stored set through unfiltered)
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts
- size: line
- cause: auto set not filtered by prefCanAuto
- confidence: sure

## A bare `AUTO` written at a group with no auto leaves puts the group path itself into the auto set
- where: packages/labkit/src/config/autoConfig.ts:165 (applyConfigWrite)
- scenario: config `{ grid: { size: 8, gap: 2 } }`, `autoPaths []`, then `applyConfigWrite(config, [], 'grid', AUTO)`. `group` is false because no auto path starts with `grid.`, so `withoutAuto` pushes `'grid'` to `unpin` and the result is `autoPaths ['grid']`. That contradicts the doc ("A bare `AUTO` at a group path changes nothing") and the ruling in unruled.md (2026-11-22). The stray `'grid'` is stored in the trial record. Pinning `grid.size` later does not remove it (`under('grid.size')` doesn't match `'grid'`), so it stays until a write at `grid` itself. Expected: the auto set stays unchanged. The function can't distinguish a group from a leaf in this case (no schema, and `held` is a record for an object leaf too), so the fix needs the caller to say what is at the path, or a check on `held`.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/autoConfig.ts, callers (trialRecordActions.ts, panelAuto.ts)
- size: function
- cause: group detected only by existing auto leaves below it
- confidence: sure

## useAutoReports advances epochs during render, so a render React throws away can hide a live report
- where: packages/labkit/src/config/autoReports.ts:55 (useAutoReports / advance)
- scenario: committed auto `{a}`, and the instrument has reported for `a` at epoch 0. A concurrent render with auto `{}` starts and is discarded (a transition is interrupted), but `advance` has already set `at.auto = {}`. The next render, with auto `{a}` again, counts `a` as going auto a second time: epoch becomes 1, the held report (epoch 0) stops showing, and the row loses its quoted value until the instrument reports again, even though `a` was never pinned in any committed state. Expected: epochs count only committed changes to the auto set.
- evidence: read
- severity: low
- size: function
- cause: ref mutated in render phase
- confidence: likely

## Files read
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/builder.ts

<!-- done: 3 findings, files read: 5 -->
